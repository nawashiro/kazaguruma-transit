import path from "node:path";

import sharp from "sharp";

import { GuideContentError } from "./errors";

export type ImageDimensions = {
  width: number;
  height: number;
};

/**
 * 公開ディレクトリの画像の実寸を測る。
 *
 * 案内ページの本文は画像の表示寸法を持たない。縦横比は画像ファイルから決める。
 * 測れないときはビルドを止める。既定値で補うと、縦横比の崩れた画像が静かに出る。
 */
export async function measureImage(
  src: string,
  { source, publicRoot }: { source: string; publicRoot: string },
): Promise<ImageDimensions> {
  if (!src.startsWith("/")) {
    throw new GuideContentError(source, `画像のパスがサイト内でない: ${src}`);
  }

  const filePath = path.join(publicRoot, src);
  try {
    const metadata = await sharp(filePath).metadata();
    if (metadata.width === undefined || metadata.height === undefined) {
      throw new GuideContentError(source, `画像の寸法が読めない: ${src}`);
    }
    return { width: metadata.width, height: metadata.height };
  } catch (error) {
    if (error instanceof GuideContentError) throw error;
    throw new GuideContentError(source, `画像を読めない: ${src}`);
  }
}
