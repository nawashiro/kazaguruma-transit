import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { loadConfig } from "../src/lib/config/config";
import { createPrismaClient } from "../src/lib/db/create-prisma-client";
import {
  readingsOfTexts,
  serializeReadings,
} from "./lib/ruby-readings";
import type { RubyReading } from "../src/lib/ruby/types";

const OUTPUT_FILE = path.join(
  process.cwd(),
  "src/lib/ruby/stop-readings.generated.json",
);

/** 停留所名と路線名から、辞書へ足す語の読みを作る。 */
export async function collectStopReadings(
  names: readonly string[],
): Promise<Record<string, RubyReading>> {
  return readingsOfTexts(names);
}

async function readNames(): Promise<string[]> {
  const config = loadConfig();
  const client = createPrismaClient(config.sqlitePath);
  try {
    const stops = await client.stop.findMany({
      select: { name: true },
      distinct: ["name"],
    });
    const routes = await client.route.findMany({
      select: { long_name: true, short_name: true },
    });
    const names = [
      ...stops.map((stop) => stop.name),
      ...routes.flatMap((route) => [route.long_name, route.short_name]),
    ];
    return [...new Set(names)].filter(
      (name): name is string => typeof name === "string" && name.trim().length > 0,
    );
  } finally {
    await client.$disconnect();
  }
}

async function main(): Promise<void> {
  const names = await readNames();
  const readings = await collectStopReadings(names);
  const serialized = serializeReadings(readings);

  if (process.argv.includes("--check")) {
    const committed = await readFile(OUTPUT_FILE, "utf8");
    if (committed !== serialized) {
      process.stderr.write(
        "停留所と路線の読み辞書が生成元と一致しません。npm run readings:stops を実行してください。\n",
      );
      process.exitCode = 1;
      return;
    }
    process.stdout.write(
      `${Object.keys(readings).length}語の停留所と路線の読みは生成元と一致します\n`,
    );
    return;
  }

  await writeFile(OUTPUT_FILE, serialized, "utf8");
  process.stdout.write(
    `${Object.keys(readings).length}語の停留所と路線の読みを書き出しました\n`,
  );
}

main().catch((error: unknown) => {
  const detail = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${detail}\n`);
  process.exitCode = 1;
});
