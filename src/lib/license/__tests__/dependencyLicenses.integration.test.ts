import { mkdir, mkdtemp, readFile, rm, writeFile } from "fs/promises";
import os from "os";
import path from "path";
import { describe, expect, it } from "@jest/globals";
import { loadDependencyLicenses, parseDependencyLicenses } from "@/lib/license/dependencyLicenses";
import { SERVER_EXTERNAL_PACKAGES } from "@/lib/license/external-server-packages";

describe("parseDependencyLicenses default ingestion", () => {
  it("parses webpack-license-plugin default array output", () => {
    const result = parseDependencyLicenses([
      { name: "react", version: "19.1.0", license: "MIT", repository: "https://github.com/facebook/react" },
      { name: "next", version: "15.3.8", license: "MIT", author: "Vercel" },
    ]);

    expect(result).toHaveLength(2);
    expect(result[0].packageName).toBe("next");
    expect(result[1].packageName).toBe("react");
  });

  it("sets UNKNOWN when license is missing", () => {
    const result = parseDependencyLicenses([{ name: "pkg", version: "1.0.0" }]);

    expect(result[0].license).toBe("UNKNOWN");
  });

  it("prefers next build output path when multiple candidate files are provided", async () => {
    const tmpRoot = await mkdtemp(path.join(os.tmpdir(), "license-loader-"));
    const firstPath = path.join(tmpRoot, ".next/server/public/licenses/dependencies.json");
    const secondPath = path.join(tmpRoot, "public/licenses/dependencies.json");

    await mkdir(path.dirname(firstPath), { recursive: true });
    await mkdir(path.dirname(secondPath), { recursive: true });
    await writeFile(
      firstPath,
      JSON.stringify([{ name: "from-next", version: "1.0.0", license: "MIT" }]),
      "utf8"
    );
    await writeFile(
      secondPath,
      JSON.stringify([{ name: "from-public", version: "1.0.0", license: "BSD-3-Clause" }]),
      "utf8"
    );

    const result = await loadDependencyLicenses([firstPath, secondPath]);
    expect(result.find((entry) => entry.packageName === "from-next")).toBeDefined();
    expect(result.find((entry) => entry.packageName === "from-public")).toBeUndefined();

    await rm(tmpRoot, { recursive: true, force: true });
  });

  it("adds the external server parser even when webpack output omits it", async () => {
    const tmpRoot = await mkdtemp(path.join(os.tmpdir(), "license-loader-"));
    const reportPath = path.join(tmpRoot, "dependencies.json");
    await writeFile(
      reportPath,
      JSON.stringify([{ name: "react", version: "19.1.0", license: "MIT" }]),
      "utf8"
    );

    const result = await loadDependencyLicenses([reportPath]);
    const openingHours = result.find(
      (entry) => entry.packageName === "opening_hours"
    );
    const packageJson = JSON.parse(
      await readFile(path.join(process.cwd(), "package.json"), "utf8")
    ) as { dependencies?: Record<string, string> };

    expect(openingHours).toMatchObject({
      packageName: "opening_hours",
      license: "LGPL-3.0-only",
    });
    expect(openingHours?.version).toBe(
      packageJson.dependencies?.["opening_hours"]
    );

    await rm(tmpRoot, { recursive: true, force: true });
  });
});

describe("external server dependencies", () => {
  it("lists every serverExternalPackages entry with its installed version and license", async () => {
    const entries = await loadDependencyLicenses("/nonexistent/path.json");

    for (const packageName of SERVER_EXTERNAL_PACKAGES) {
      const manifest = JSON.parse(
        await readFile(
          path.join(process.cwd(), "node_modules", ...packageName.split("/"), "package.json"),
          "utf8"
        )
      ) as { version?: string; license?: string };
      const entry = entries.find((item) => item.packageName === packageName);

      expect(entry).toBeDefined();
      expect(entry?.version).toBe(manifest.version);
      expect(entry?.license).toBe(manifest.license ?? "UNKNOWN");
    }

    // webpack-license-pluginの出力に載らない相依も欠けない
    expect(entries).toContainEqual(
      expect.objectContaining({ packageName: "fontkit", version: "3.0.0" })
    );
  });

  it("keeps a package without a license field as UNKNOWN", async () => {
    const tmpRoot = await mkdtemp(path.join(os.tmpdir(), "license-loader-"));
    const nodeModules = path.join(tmpRoot, "node_modules");

    for (const packageName of SERVER_EXTERNAL_PACKAGES) {
      const packageDirectory = path.join(nodeModules, ...packageName.split("/"));

      await mkdir(packageDirectory, { recursive: true });
      await writeFile(
        path.join(packageDirectory, "package.json"),
        JSON.stringify(
          packageName === "fontkit"
            ? { name: packageName, version: "3.0.0" }
            : { name: packageName, version: "1.0.0", license: "MIT" }
        ),
        "utf8"
      );
    }

    const entries = await loadDependencyLicenses("/nonexistent/path.json", nodeModules);
    const entriesByName = new Map(entries.map((entry) => [entry.packageName, entry]));

    expect(entriesByName.get("fontkit")?.license).toBe("UNKNOWN");
    expect(entriesByName.get("pdfkit")?.license).toBe("MIT");

    await rm(tmpRoot, { recursive: true, force: true });
  });

  it("keeps the installed license name instead of a hard-coded value", async () => {
    const entries = await loadDependencyLicenses("/nonexistent/path.json");
    const openingHours = entries.find(
      (entry) => entry.packageName === "opening_hours"
    );

    expect(openingHours).toMatchObject({
      packageName: "opening_hours",
      license: "LGPL-3.0-only",
      author: expect.stringContaining("Dmitry Marakasov"),
    });
  });
});
