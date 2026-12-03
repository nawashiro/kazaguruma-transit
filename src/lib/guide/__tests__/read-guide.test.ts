import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import sharp from "sharp";

import { GuideContentError } from "@/lib/guide/errors";
import { readGuide } from "@/lib/guide/read-guide";

const roots: string[] = [];

function createRoot(): string {
  const root = mkdtempSync(path.join(tmpdir(), "read-guide-"));
  roots.push(root);
  return root;
}

function writeGuide(root: string, name: string, body: string): void {
  const directory = path.join(root, "content", "guides");
  mkdirSync(directory, { recursive: true });
  writeFileSync(path.join(directory, name), body, "utf8");
}

async function writeImage(root: string, src: string): Promise<void> {
  const filePath = path.join(root, "public", src);
  mkdirSync(path.dirname(filePath), { recursive: true });
  await sharp({
    create: {
      width: 120,
      height: 240,
      channels: 3,
      background: { r: 255, g: 255, b: 255 },
    },
  })
    .png()
    .toFile(filePath);
}

const VALID = `---
title: 見出し
description: 説明
---

## 節

本文です。
`;

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("readGuide", () => {
  it("本文を読んで文書にする", async () => {
    const root = createRoot();
    writeGuide(root, "usage.md", VALID);

    const page = await readGuide({ name: "usage.md", rootDir: root });

    expect(page.document.sections).toHaveLength(1);
    expect(page.images.size).toBe(0);
  });

  it("本文が無ければエラーにする", async () => {
    const root = createRoot();

    await expect(
      readGuide({ name: "usage.md", rootDir: root }),
    ).rejects.toThrow(GuideContentError);
    await expect(
      readGuide({ name: "usage.md", rootDir: root }),
    ).rejects.toThrow(/本文ファイルを読めない/u);
  });

  it("参照する画像の実寸を測る", async () => {
    const root = createRoot();
    writeGuide(
      root,
      "usage.md",
      `${VALID}
![代替文字](/images/probe.png)
`,
    );
    await writeImage(root, "images/probe.png");

    const page = await readGuide({ name: "usage.md", rootDir: root });

    expect(page.images.get("/images/probe.png")).toEqual({
      width: 120,
      height: 240,
    });
  });

  it("画像が無ければエラーにする", async () => {
    const root = createRoot();
    writeGuide(
      root,
      "usage.md",
      `${VALID}
![代替文字](/images/missing.png)
`,
    );

    await expect(
      readGuide({ name: "usage.md", rootDir: root }),
    ).rejects.toThrow(/画像を読めない/u);
  });
});
