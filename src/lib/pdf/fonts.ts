/**
 * 印刷用PDFの組版に使う和文フォントを取得し、内容のハッシュで固定する。
 *
 * 同梱しない理由は、リポジトリへ26MBのバイナリを積まないため。取得物は
 * 内容がハッシュと一致したときだけキャッシュとして扱う。同梱と違って
 * 取得元が消えれば取得できないので、ハッシュを照合して別物を黙って
 * 使わないようにする。
 *
 * BIZ UDGothicは SIL Open Font License 1.1。
 * https://github.com/googlefonts/morisawa-biz-ud-gothic
 * Noto Sans CJK JPは SIL Open Font License 1.1。
 * https://github.com/notofonts/noto-cjk
 */

import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

export interface PrintFontSource {
  readonly fileName: string;
  readonly url: string;
  /** 取得物のSHA-256。小文字の16進64桁。 */
  readonly sha256: string;
}

export interface PrintFontsResult {
  readonly status: "success";
  readonly paths: Readonly<Record<string, string>>;
  /** 今回取得した本数。 */
  readonly downloaded: number;
}

export interface PrintFontsFailure {
  readonly status: "error";
  readonly error: Error;
}

export interface EnsurePrintFontsOptions {
  readonly cacheDirectory: string;
  readonly fetch: (uri: string) => Promise<Response>;
  readonly sources?: readonly PrintFontSource[];
  readonly report?: (message: string) => void;
}

const BIZ_REPOSITORY =
  "https://raw.githubusercontent.com/googlefonts/morisawa-biz-ud-gothic/v1.051/fonts/ttf";
const NOTO_REPOSITORY =
  "https://raw.githubusercontent.com/notofonts/noto-cjk/Sans2.004/Sans/OTF/Japanese";

export const PRINT_FONT_FILES: readonly PrintFontSource[] = [
  {
    fileName: "BIZUDGothic-Regular.ttf",
    url: `${BIZ_REPOSITORY}/BIZUDGothic-Regular.ttf`,
    sha256:
      "7d2b48d84ef4e65c9f85bcf65fb1fb41c92b134be641fab6a7141d597c9a92b0",
  },
  {
    fileName: "BIZUDGothic-Bold.ttf",
    url: `${BIZ_REPOSITORY}/BIZUDGothic-Bold.ttf`,
    sha256:
      "c686d1b05b36d98473d98f67e74e96048a5ad6695de143111b8328b78900006e",
  },
  {
    fileName: "NotoSansCJKjp-Regular.otf",
    url: `${NOTO_REPOSITORY}/NotoSansCJKjp-Regular.otf`,
    sha256:
      "68a3fc98800b2a27b371f2fb79991daf3633bd89309d4ffaa6946fd587f375b5",
  },
];

export function sha256Of(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function readIfPresent(path: string): Promise<Buffer | null> {
  try {
    return await readFile(path);
  } catch {
    return null;
  }
}

/**
 * 3本を`cacheDirectory`へ用意し、絶対パスを返す。内容がハッシュと一致する
 * 取得物があれば取得しない。一致しない取得物は書かずに失敗する。
 */
export async function ensurePrintFonts(
  options: EnsurePrintFontsOptions,
): Promise<PrintFontsResult | PrintFontsFailure> {
  const sources = options.sources ?? PRINT_FONT_FILES;
  const paths: Record<string, string> = {};
  let downloaded = 0;

  try {
    await mkdir(options.cacheDirectory, { recursive: true });
  } catch (error) {
    return {
      status: "error",
      error: new Error(
        `フォントの置き場所を作れません: ${options.cacheDirectory}: ${describe(error)}`,
      ),
    };
  }

  for (const source of sources) {
    const path = join(options.cacheDirectory, source.fileName);
    paths[source.fileName] = path;

    const cached = await readIfPresent(path);
    if (cached !== null && sha256Of(cached) === source.sha256) {
      options.report?.(`フォントを使い回します: ${source.fileName}`);
      continue;
    }

    options.report?.(`フォントを取得します: ${source.fileName}`);
    let bytes: Buffer;
    try {
      const response = await options.fetch(source.url);
      if (!response.ok) {
        return {
          status: "error",
          error: new Error(
            `フォントを取得できません: ${source.url} (${response.status})`,
          ),
        };
      }
      bytes = Buffer.from(await response.arrayBuffer());
    } catch (error) {
      return {
        status: "error",
        error: new Error(
          `フォントを取得できません: ${source.url}: ${describe(error)}`,
        ),
      };
    }

    const digest = sha256Of(bytes);
    if (digest !== source.sha256) {
      return {
        status: "error",
        error: new Error(
          `フォントのハッシュが一致しません: ${source.fileName} (期待 ${source.sha256}、実際 ${digest})`,
        ),
      };
    }

    const temporary = `${path}.${process.pid}.tmp`;
    try {
      await writeFile(temporary, bytes);
      await rename(temporary, path);
    } catch (error) {
      return {
        status: "error",
        error: new Error(
          `フォントを置けません: ${path}: ${describe(error)}`,
        ),
      };
    }
    downloaded += 1;
  }

  return { status: "success", paths, downloaded };
}

/** 既定の置き場所。状態の置き場所と同じ根を使う。 */
export function printFontCacheDirectory(stateRoot: string): string {
  return join(stateRoot, "cache", "fonts");
}
