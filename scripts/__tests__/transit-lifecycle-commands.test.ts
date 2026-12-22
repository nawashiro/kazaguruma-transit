/** @jest-environment node */

import { spawn } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const projectRoot = path.resolve(__dirname, "../..");
const scripts = JSON.parse(readFileSync(path.join(projectRoot, "package.json"), "utf8")).scripts;

async function waitFor(predicate: () => boolean): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error("Timed out waiting for lifecycle event");
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

it("dev runs GTFS import, data preparation, then the dev server", () => {
  expect(scripts.dev).toContain("npm run prepare-data");
  expect(scripts.dev.indexOf("npm run import-gtfs")).toBeLessThan(
    scripts.dev.indexOf("npm run prepare-data"),
  );
  expect(scripts.dev.indexOf("npm run prepare-data")).toBeLessThan(
    scripts.dev.indexOf("next "),
  );
});

it("start runs GTFS import and the readings check, then delegates preparation and serving to the server wrapper", () => {
  expect(scripts.start).toContain("tsx scripts/start-server.ts");
  expect(scripts.start.indexOf("npm run import-gtfs")).toBeLessThan(
    scripts.start.indexOf("npm run readings:check"),
  );
  expect(scripts.start.indexOf("npm run readings:check")).toBeLessThan(
    scripts.start.indexOf("tsx scripts/start-server.ts"),
  );
  expect(scripts.start).not.toContain("npm run prepare-data");
  expect(scripts.start).not.toContain("next start");
});

it.each(["dev", "start"])("%s waits for rebuild and refuses to serve after failure", async (command) => {
  const cwd = mkdtempSync(path.join(tmpdir(), "transit-command-"));
  const bin = path.join(cwd, "node_modules/.bin");
  mkdirSync(bin, { recursive: true });
  writeFileSync(path.join(cwd, "package.json"), JSON.stringify({scripts: { [command]: scripts[command], "import-gtfs": scripts["import-gtfs"], "prepare-data": "tsx scripts/prepare-data.ts", "readings:check": scripts["readings:check"] }}));
  const events = path.join(cwd, "events");
  const release = path.join(cwd, "release");
  for (const name of ["prisma", "tsx", "next"]) {
    const filename = path.join(bin, name);
    writeFileSync(filename, `#!${process.execPath}\n
      const fs = require('node:fs');
      const args = process.argv.slice(2);
      const event = ${JSON.stringify(name)} + ':' + args.join(' ');
      fs.appendFileSync(${JSON.stringify(events)}, event + '\\n');
      if (${JSON.stringify(name)} === 'tsx') {
        if (args[0] === 'scripts/start-server.ts') process.exit(0);
        if (args[0] !== 'scripts/import-gtfs.ts' && args[0] !== 'scripts/prepare-data.ts' && args[0] !== 'scripts/check-ruby-coverage.ts') process.exit(9);
        if (args[0] === 'scripts/prepare-data.ts' || args[0] === 'scripts/check-ruby-coverage.ts') process.exit(0);
        const timer = setInterval(() => {
          if (fs.existsSync(${JSON.stringify(release)})) {
            clearInterval(timer);
            const status = Number(fs.readFileSync(${JSON.stringify(release)}, 'utf8'));
            fs.appendFileSync(${JSON.stringify(events)}, 'rebuild:' + status + '\\n');
            process.exit(status);
          }
        }, 20);
      }
    `);
    chmodSync(filename, 0o755);
  }
  try {
    for (const status of [0, 1]) {
      rmSync(events, { force: true });
      rmSync(release, { force: true });
      const child = spawn("npm", ["run", command], {cwd, stdio: "pipe"});
      const output: string[] = [];
      child.stdout.on("data", (data) => output.push(String(data)));
      child.stderr.on("data", (data) => output.push(String(data)));
      const completion = new Promise<number | null>((resolve) => child.on("close", resolve));
      try {
        await waitFor(() => existsSync(events) && readFileSync(events, "utf8").includes("tsx:scripts/import-gtfs.ts"));
        expect(readFileSync(events, "utf8")).not.toContain("next:");
        writeFileSync(release, String(status));
        const exitStatus = await completion;
        const recorded = readFileSync(events, "utf8");
        if (status === 0) {
          expect({exitStatus, output: output.join("")}).toEqual({exitStatus: 0, output: expect.any(String)});
          if (command === "dev") {
            expect(recorded.indexOf("tsx:scripts/prepare-data.ts")).toBeGreaterThan(recorded.indexOf("rebuild:0"));
            expect(recorded.indexOf("next:")).toBeGreaterThan(recorded.indexOf("tsx:scripts/prepare-data.ts"));
          } else {
            expect(recorded.indexOf("tsx:scripts/start-server.ts")).toBeGreaterThan(recorded.indexOf("tsx:scripts/check-ruby-coverage.ts"));
            expect(recorded).not.toContain("tsx:scripts/prepare-data.ts");
            expect(recorded).not.toContain("next:");
          }
        } else {
          expect(exitStatus).not.toBe(0);
          expect(recorded).not.toContain("next:");
          expect(recorded).not.toContain("tsx:scripts/prepare-data.ts");
        }
      } finally {
        child.kill();
      }
    }
  } finally {
    rmSync(cwd, {recursive: true, force: true});
  }
}, 30_000);

it.each(["dev", "start"])(
  "%s refuses to serve and names the source when data preparation fails",
  async (command) => {
    const cwd = mkdtempSync(path.join(tmpdir(), "transit-prepare-failure-"));
    const bin = path.join(cwd, "node_modules/.bin");
    mkdirSync(bin, { recursive: true });
    writeFileSync(
      path.join(cwd, "package.json"),
      JSON.stringify({
        scripts: {
          [command]: scripts[command],
          "import-gtfs": scripts["import-gtfs"],
          "prepare-data": "tsx scripts/prepare-data.ts",
          "readings:check": scripts["readings:check"],
        },
      }),
    );
    const events = path.join(cwd, "events");
    for (const name of ["prisma", "tsx", "next"]) {
      const filename = path.join(bin, name);
      writeFileSync(
        filename,
        `#!${process.execPath}\n
        const fs = require('node:fs');
        const args = process.argv.slice(2);
        fs.appendFileSync(${JSON.stringify(events)}, ${JSON.stringify(name)} + ':' + args.join(' ') + '\\n');
        if (${JSON.stringify(name)} === 'tsx' && args[0] === 'scripts/prepare-data.ts') {
          process.stderr.write('OSM抽出の取得に失敗しました (503): https://osm.download.movisda.io/admin/JP-13-latest.osm.pbf\\n');
          process.exit(1);
        }
        if (${JSON.stringify(name)} === 'tsx' && args[0] === 'scripts/start-server.ts') {
          process.stderr.write('OSM抽出の取得に失敗しました (503): https://osm.download.movisda.io/admin/JP-13-latest.osm.pbf\\n');
          process.exit(1);
        }
      `,
      );
      chmodSync(filename, 0o755);
    }
    try {
      const child = spawn("npm", ["run", command], { cwd, stdio: "pipe" });
      const output: string[] = [];
      child.stdout.on("data", (data) => output.push(String(data)));
      child.stderr.on("data", (data) => output.push(String(data)));
      const exitStatus = await new Promise<number | null>((resolve) =>
        child.on("close", resolve),
      );
      const recorded = readFileSync(events, "utf8");

      expect(exitStatus).not.toBe(0);
      expect(recorded).not.toContain("next:");
      expect(output.join("")).toContain("osm.download.movisda.io");
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  },
  30_000,
);

it("build does not invoke GTFS or modify the runtime database", async () => {
  const cwd = mkdtempSync(path.join(tmpdir(), "transit-build-"));
  const bin = path.join(cwd, "node_modules/.bin");
  mkdirSync(bin, {recursive: true});
  const db = path.join(cwd, "runtime.db");
  const original = "runtime timetable and rate counters";
  writeFileSync(db, original);
  writeFileSync(path.join(cwd, "package.json"), JSON.stringify({scripts: {build: scripts.build, "import-gtfs": scripts["import-gtfs"]}}));
  for (const name of ["prisma", "next", "tsx"]) {
    const filename = path.join(bin, name);
    writeFileSync(filename, `#!${process.execPath}\nprocess.exit(${name === "tsx" ? 23 : 0});`);
    chmodSync(filename, 0o755);
  }
  try {
    const child = spawn("npm", ["run", "build"], {cwd, stdio: "ignore"});
    const status = await new Promise((resolve) => child.on("close", resolve));
    expect(status).toBe(0);
    expect(readFileSync(db, "utf8")).toBe(original);
  } finally {
    rmSync(cwd, {recursive: true, force: true});
  }
});
