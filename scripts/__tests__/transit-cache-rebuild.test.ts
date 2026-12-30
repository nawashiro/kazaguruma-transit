/** @jest-environment node */

import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const projectRoot = path.resolve(__dirname, "../..");
const tsxCli = path.join(projectRoot, "node_modules/tsx/dist/cli.mjs");

function run(cwd: string, args: string[], env: Record<string, string> = {}): void {
  const result = spawnSync(process.execPath, args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, FORCE_COLOR: "0", ...env },
    timeout: 30_000,
  });
  expect(result.error).toBeUndefined();
  if (result.status !== 0) {
    throw new Error(`${result.stdout}\n${result.stderr}`);
  }
}

it("replaces old data and resets counters without manual deletion", () => {
  const cwd = mkdtempSync(path.join(tmpdir(), "transit-cache-rebuild-"));
  const fixture = path.join(cwd, "gtfs");
  cpSync(path.join(projectRoot, "ci/gtfs"), fixture, { recursive: true });
  writeFileSync(
    path.join(cwd, "transit-config.json"),
    JSON.stringify({
      sqlitePath: "custom-cache/transit.db",
      agencies: [{ agency_key: "synthetic", path: "gtfs" }],
      verbose: false,
    }),
  );
  const queryScript = path.join(cwd, "query.mts");
  writeFileSync(queryScript, `
    import assert from "node:assert/strict";
    import { prisma } from ${JSON.stringify(path.join(projectRoot, "src/lib/db/prisma.ts"))};
    try {
      assert.equal(await prisma.rateLimit.count(), 0);
      await prisma.rateLimit.create({data: {key: "127.0.0.1", count: 1, last_access: BigInt(123)}});
      assert.equal((await prisma.rateLimit.findUniqueOrThrow({where: {key: "127.0.0.1"}})).last_access, BigInt(123));
      assert.equal(await prisma.stop.count(), 2);
      assert.equal(await prisma.stop.findUnique({where: {id: "stale-only"}}), null);
      const departures = await prisma.stopTime.findMany({
        where: {stop_id: "000001", trip: {route_id: "0007", service_id: "サービス_日本語_01"}},
        orderBy: {stop_sequence: "asc"},
        select: {departure_time: true},
      });
      assert.deepEqual(departures.map((row) => row.departure_time), [process.env.EXPECTED_TIME || "07:00:00"]);
      assert.equal(await prisma.calendarDate.count(), 2);
    } finally {
      await prisma.$disconnect();
    }
  `);
  try {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      run(cwd, [tsxCli, "--tsconfig", path.join(projectRoot, "tsconfig.json"), path.join(projectRoot, "scripts/import-gtfs.ts")]);
      run(cwd, [tsxCli, "--tsconfig", path.join(projectRoot, "tsconfig.json"), queryScript], {
        EXPECTED_TIME: attempt === 0 ? "07:00:00" : "08:00:00",
      });
      if (attempt > 0) break;
      const staleScript = path.join(cwd, "stale.mts");
      writeFileSync(staleScript, `
        import { prisma } from ${JSON.stringify(path.join(projectRoot, "src/lib/db/prisma.ts"))};
        await prisma.stop.create({data: {id: "stale-only", name: "Old stop", lat: 0, lon: 0}});
        await prisma.$disconnect();
      `);
      run(cwd, [tsxCli, "--tsconfig", path.join(projectRoot, "tsconfig.json"), staleScript]);
      const times = path.join(fixture, "stop_times.txt");
      writeFileSync(times, readFileSync(times, "utf8").replaceAll("07:00:00", "08:00:00"));
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}, 60_000);
