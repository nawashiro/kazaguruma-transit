import { tokenize } from "kuromojin";

import { collectTexts } from "./lib/ruby-readings";

const KANJI = /[\u4e00-\u9fff\u3400-\u4dbf々]/u;

/**
 * 抽出した文字のうち、読み辞書に載っていない漢字語を出現回数つきで一覧する。
 * 読み辞書を足すか、その語のルビを諦めるかを決めるための確認用。
 */
async function main(): Promise<void> {
  const { READINGS } = await import("../src/lib/ruby/annotate");
  const counts = new Map<string, number>();

  for (const text of await collectTexts()) {
    for (const token of await tokenize(text)) {
      const surface = token.surface_form;
      if (!KANJI.test(surface)) continue;
      if (token.pos_detail_1 === "数") continue;
      if (token.reading === undefined || token.reading === "*") continue;
      if (READINGS[surface] !== undefined) continue;
      counts.set(surface, (counts.get(surface) ?? 0) + 1);
    }
  }

  const sorted = [...counts.entries()].sort(
    ([leftSurface, leftCount], [rightSurface, rightCount]) =>
      rightCount - leftCount ||
      (leftSurface < rightSurface ? -1 : leftSurface > rightSurface ? 1 : 0),
  );
  process.stdout.write(`読みのない語: ${sorted.length}件\n`);
  for (const [surface, count] of sorted) {
    process.stdout.write(`${String(count).padStart(4, " ")}  ${surface}\n`);
  }
}

main().catch((error: unknown) => {
  const detail = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${detail}\n`);
  process.exitCode = 1;
});
