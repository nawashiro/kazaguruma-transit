import { WALK_NETWORK_VERSION } from "../walk-network";

/**
 * テスト用のartifactの封筒。生成日時と抽出日時は固定で、入力のダイジェストは
 * 内容に依存しない。封筒の値を変えたいテストだけが上書きする。
 */
export function testWalkEnvelope(
  overrides: Partial<{
    version: number;
    generatedAt: string;
    osmExtractAt: string;
    inputsDigest: string;
  }> = {},
) {
  return {
    version: WALK_NETWORK_VERSION,
    generatedAt: "2026-11-20T00:00:00.000Z",
    osmExtractAt: "2026-11-20T00:00:00.000Z",
    inputsDigest: "0123456789abcdef",
    ...overrides,
  };
}
