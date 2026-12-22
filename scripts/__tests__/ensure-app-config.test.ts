import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const projectRoot = path.resolve(__dirname, "../..");
const ensureScriptPath = path.join(projectRoot, "scripts/ensure-app-config.mjs");
const requiredConfigFiles = ["app-config.json", "app-config.local.json"];

describe("ensure-app-config deployment boundary", () => {
  const temporaryDirectories: string[] = [];

  function createProjectDirectory(): string {
    const directory = mkdtempSync(path.join(tmpdir(), "ensure-app-config-"));
    temporaryDirectories.push(directory);
    return directory;
  }

  function writeConfig(
    cwd: string,
    fileName: string,
    appUrl: string,
  ): void {
    writeFileSync(
      path.join(cwd, fileName),
      `${JSON.stringify({ appUrl }, null, 2)}\n`,
    );
  }

  function writeValidConfigs(cwd: string): void {
    for (const fileName of requiredConfigFiles) {
      writeConfig(cwd, fileName, "http://localhost:3000");
    }
  }

  function runEnsureScript(
    cwd: string,
    environment: Partial<NodeJS.ProcessEnv> = {},
  ) {
    return spawnSync(process.execPath, [ensureScriptPath], {
      cwd,
      encoding: "utf8",
      env: { ...process.env, ...environment },
    });
  }

  afterEach(() => {
    for (const directory of temporaryDirectories) {
      rmSync(directory, { force: true, recursive: true });
    }
    temporaryDirectories.length = 0;
  });

  it("succeeds when both environment configurations exist and the selected one is valid", () => {
    const cwd = createProjectDirectory();
    writeValidConfigs(cwd);

    const result = runEnsureScript(cwd);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
  });

  it.each(requiredConfigFiles)(
    "fails naming the missing %s and does not create it",
    (missingFile) => {
      const cwd = createProjectDirectory();
      for (const fileName of requiredConfigFiles) {
        if (fileName !== missingFile) {
          writeConfig(cwd, fileName, "http://localhost:3000");
        }
      }

      const result = runEnsureScript(cwd);

      expect(result.error).toBeUndefined();
      expect(result.status).not.toBeNull();
      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain(missingFile);
      expect(existsSync(path.join(cwd, missingFile))).toBe(false);
    },
  );

  it("fails from a cwd with only the template and does not generate configuration", () => {
    const cwd = createProjectDirectory();
    writeFileSync(path.join(cwd, "app-config.json.example"), "{}\n");

    const result = runEnsureScript(cwd);

    expect(result.error).toBeUndefined();
    expect(result.status).not.toBe(0);
    for (const fileName of requiredConfigFiles) {
      expect(result.stderr).toContain(fileName);
      expect(existsSync(path.join(cwd, fileName))).toBe(false);
    }
  });

  it("rejects an http appUrl for a deployment host and names the file", () => {
    const cwd = createProjectDirectory();
    writeValidConfigs(cwd);
    writeConfig(cwd, "app-config.json", "http://example.test");

    const result = runEnsureScript(cwd, { APP_CONFIG_ENV: "production" });

    expect(result.error).toBeUndefined();
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("app-config.json");
    expect(result.stderr).toContain("https");
  });

  it("accepts an http appUrl for localhost", () => {
    const cwd = createProjectDirectory();
    writeValidConfigs(cwd);

    const result = runEnsureScript(cwd, { APP_CONFIG_ENV: "local" });

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
  });

  it("rejects an appUrl that is not an absolute URL", () => {
    const cwd = createProjectDirectory();
    writeValidConfigs(cwd);
    writeConfig(cwd, "app-config.local.json", "example.test");

    const result = runEnsureScript(cwd, { APP_CONFIG_ENV: "local" });

    expect(result.error).toBeUndefined();
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("app-config.local.json");
    expect(result.stderr).toContain("絶対URL");
  });

  it("validates only the configuration selected for the environment", () => {
    const cwd = createProjectDirectory();
    writeConfig(cwd, "app-config.json", "http://example.test");
    writeConfig(cwd, "app-config.local.json", "http://localhost:3000");

    const result = runEnsureScript(cwd, { APP_CONFIG_ENV: "local" });

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
  });

  it("accepts an https deployment configuration", () => {
    const cwd = createProjectDirectory();
    writeConfig(cwd, "app-config.json", "https://example.test");
    writeConfig(cwd, "app-config.local.json", "http://localhost:3000");

    const result = runEnsureScript(cwd, { APP_CONFIG_ENV: "production" });

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
  });

  it("rejects an unknown APP_CONFIG_ENV value", () => {
    const cwd = createProjectDirectory();
    writeValidConfigs(cwd);

    const result = runEnsureScript(cwd, { APP_CONFIG_ENV: "staging" });

    expect(result.error).toBeUndefined();
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("APP_CONFIG_ENV");
  });
});
