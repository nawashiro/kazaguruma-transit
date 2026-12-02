import fs from "node:fs";
import path from "node:path";

const readSource = (file: string) =>
  fs.readFileSync(path.resolve(process.cwd(), file), "utf8");

describe("依頼されたKISSレイアウト契約", () => {
  it.each([
    "src/app/discussions/page.tsx",
    "src/app/discussions/[naddr]/page.tsx",
  ])("%s の主要セクションをPCでも二列にしない", (file) => {
    expect(readSource(file)).not.toContain("lg:grid-cols-2");
  });

  it("案内ページの画像へ共通のレスポンシブ寸法を指定する", () => {
    const source = readSource("src/components/guide/GuideRender.tsx");

    expect(source).toContain('className="h-auto w-full max-w-[300px]"');
    expect(source).toMatch(
      /IMAGE_SIZES\s*=\s*`\(max-width: 640px\) calc\(100vw - 4rem\), \$\{IMAGE_MAX_WIDTH_PX\}px`/u,
    );
    expect(source).toContain("IMAGE_MAX_WIDTH_PX = 300");
  });

  it("設定の未ログイン表示に人物アイコンを置かない", () => {
    expect(readSource("src/app/settings/page.tsx")).not.toContain(
      "UserCircleIcon",
    );
  });
});
