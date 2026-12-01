/** @jest-environment node */

import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  PRINT_FONT_FILES,
  ensurePrintFonts,
  sha256Of,
} from "@/lib/pdf/fonts";

function responseOf(bytes: Buffer): Response {
  return {
    ok: true,
    status: 200,
    arrayBuffer: async () =>
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  } as unknown as Response;
}

describe("sha256Of", () => {
  it("空の入力に対して既知のハッシュを返す", () => {
    expect(sha256Of(Buffer.alloc(0))).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
  });
});

describe("PRINT_FONT_FILES", () => {
  it("PDFの組版に使う3本を、取得元とハッシュつきで持つ", () => {
    expect(PRINT_FONT_FILES.map((entry) => entry.fileName).sort()).toEqual([
      "BIZUDGothic-Bold.ttf",
      "BIZUDGothic-Regular.ttf",
      "NotoSansCJKjp-Regular.otf",
    ]);
    for (const entry of PRINT_FONT_FILES) {
      expect(entry.url).toMatch(/^https:\/\//);
      expect(entry.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });
});

describe("ensurePrintFonts", () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "print-fonts-"));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  const bytesOf = (seed: string) => Buffer.from(`font-${seed}`, "utf8");

  it("取得した3本をキャッシュのディレクトリへ置き、パスを返す", async () => {
    const requests: string[] = [];
    const sources = PRINT_FONT_FILES.map((entry) => ({
      ...entry,
      sha256: sha256Of(bytesOf(entry.fileName)),
    }));

    const result = await ensurePrintFonts({
      cacheDirectory: directory,
      sources,
      fetch: async (uri) => {
        requests.push(uri);
        const name = uri.split("/").pop() ?? "";
        return responseOf(bytesOf(name));
      },
    });

    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(requests).toHaveLength(sources.length);
    expect(result.downloaded).toBe(sources.length);
    for (const entry of sources) {
      const path = join(directory, entry.fileName);
      expect(result.paths[entry.fileName]).toBe(path);
      expect(await readFile(path)).toEqual(bytesOf(entry.fileName));
    }
  });

  it("キャッシュに正しい内容があれば取得しない", async () => {
    const sources = PRINT_FONT_FILES.map((entry) => ({
      ...entry,
      sha256: sha256Of(bytesOf(entry.fileName)),
    }));
    for (const entry of sources) {
      await writeFile(join(directory, entry.fileName), bytesOf(entry.fileName));
    }

    let fetched = 0;
    const result = await ensurePrintFonts({
      cacheDirectory: directory,
      sources,
      fetch: async () => {
        fetched += 1;
        return responseOf(Buffer.from("unexpected"));
      },
    });

    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(fetched).toBe(0);
    expect(result.downloaded).toBe(0);
  });

  it("ハッシュが合わない取得物はキャッシュへ書かずに失敗する", async () => {
    const sources = PRINT_FONT_FILES.slice(0, 1).map((entry) => ({
      ...entry,
      sha256: sha256Of(Buffer.from("expected")),
    }));

    const result = await ensurePrintFonts({
      cacheDirectory: directory,
      sources,
      fetch: async () => responseOf(Buffer.from("tampered")),
    });

    expect(result.status).toBe("error");
    if (result.status !== "error") return;
    expect(result.error.message).toContain("ハッシュ");
    await expect(
      stat(join(directory, sources[0].fileName)),
    ).rejects.toThrow();
  });

  it("キャッシュの内容が壊れていれば取り直す", async () => {
    const sources = PRINT_FONT_FILES.slice(0, 1).map((entry) => ({
      ...entry,
      sha256: sha256Of(bytesOf(entry.fileName)),
    }));
    await writeFile(join(directory, sources[0].fileName), Buffer.from("broken"));

    let fetched = 0;
    const result = await ensurePrintFonts({
      cacheDirectory: directory,
      sources,
      fetch: async () => {
        fetched += 1;
        return responseOf(bytesOf(sources[0].fileName));
      },
    });

    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(fetched).toBe(1);
    expect(await readFile(join(directory, sources[0].fileName))).toEqual(
      bytesOf(sources[0].fileName),
    );
  });

  it("取得に失敗したら理由を含む失敗を返す", async () => {
    const sources = PRINT_FONT_FILES.slice(0, 1);
    const result = await ensurePrintFonts({
      cacheDirectory: directory,
      sources,
      fetch: async () => ({ ok: false, status: 503 }) as unknown as Response,
    });

    expect(result.status).toBe("error");
    if (result.status !== "error") return;
    expect(result.error.message).toContain("503");
  });
});
