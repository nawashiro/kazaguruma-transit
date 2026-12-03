import { readFile } from "node:fs/promises";
import path from "node:path";

import { GuideContentError } from "./errors";
import { measureImage, type ImageDimensions } from "./image-metadata";
import { parseGuide } from "./parse";
import type { GuideDocument } from "./types";

export const GUIDE_DIRECTORY = "content/guides";
export const PUBLIC_DIRECTORY = "public";

export type GuidePage = {
  document: GuideDocument;
  images: ReadonlyMap<string, ImageDimensions>;
};

export type ReadGuideOptions = {
  /** 本文のファイル名。`content/guides/`からの相対名。 */
  name: string;
  /** 読み込みの起点。省略すると作業ディレクトリ。 */
  rootDir?: string;
};

/**
 * 案内ページの本文と、その中で参照する画像の実寸を読む。
 *
 * 本文が無いか読めないときは `GuideContentError` を投げる。空の本文で画面を
 * 組み立てない。画像の寸法は本文の記法ではなく、ファイルから測る。
 */
export async function readGuide({
  name,
  rootDir = process.cwd(),
}: ReadGuideOptions): Promise<GuidePage> {
  const source = path.posix.join(GUIDE_DIRECTORY, name);
  const filePath = path.join(rootDir, source);

  let raw: string;
  try {
    raw = await readFile(filePath, "utf8");
  } catch {
    throw new GuideContentError(source, "本文ファイルを読めない");
  }

  const document = parseGuide(raw, { source });
  const images = new Map<string, ImageDimensions>();

  for (const section of document.sections) {
    for (const block of section.children) {
      if (block.type !== "image") continue;
      if (images.has(block.url)) continue;
      images.set(
        block.url,
        await measureImage(block.url, {
          source,
          publicRoot: path.join(rootDir, PUBLIC_DIRECTORY),
        }),
      );
    }
  }

  return { document, images };
}
