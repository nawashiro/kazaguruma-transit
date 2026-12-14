import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { collectReadings, serializeReadings } from "./lib/ruby-readings";

const OUTPUT_FILE = path.join(
  process.cwd(),
  "src/lib/ruby/readings.generated.json",
);

async function main(): Promise<void> {
  const readings = await collectReadings();
  const serialized = serializeReadings(readings);

  if (process.argv.includes("--check")) {
    const committed = await readFile(OUTPUT_FILE, "utf8");
    if (committed !== serialized) {
      process.stderr.write(
        "読み辞書が生成元と一致しません。npm run readings:generate を実行してください。\n",
      );
      process.exitCode = 1;
      return;
    }
    process.stdout.write(`${Object.keys(readings).length}語の読み辞書は生成元と一致します\n`);
    return;
  }

  await writeFile(OUTPUT_FILE, serialized, "utf8");
  process.stdout.write(`${Object.keys(readings).length}語の読みを書き出しました\n`);
}

main().catch((error: unknown) => {
  const detail = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${detail}\n`);
  process.exitCode = 1;
});
