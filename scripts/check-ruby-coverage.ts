import { loadConfig } from "../src/lib/config/config";
import { createPrismaClient } from "../src/lib/db/create-prisma-client";
import { warnUnreadableNames } from "../src/lib/ruby/coverage";

/** 取り込んだ停留所名と路線名が、同梱した読み辞書で読めるかを検査する。 */
async function main(): Promise<void> {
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
      ...new Set([
        ...stops.map((stop) => stop.name),
        ...routes.flatMap((route) => [route.long_name, route.short_name]),
      ]),
    ].filter(
      (name): name is string => typeof name === "string" && name.length > 0,
    );
    warnUnreadableNames(names);
  } finally {
    await client.$disconnect();
  }
}

main().catch((error: unknown) => {
  const detail = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${detail}\n`);
  process.exitCode = 1;
});
