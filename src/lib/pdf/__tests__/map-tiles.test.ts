/** @jest-environment node */

import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  PRINT_MAP_USER_AGENT,
  TILE_MAX_AGE_DAYS,
  createTileFetcher,
} from "../map-tiles";

const PNG_BYTES = Buffer.from("not-a-real-png", "utf8");

function responseOf(
  bytes: Buffer,
  headers: Record<string, string> = {},
): Response {
  return {
    ok: true,
    status: 200,
    headers: {
      get: (name: string) => headers[name.toLowerCase()] ?? null,
    },
    arrayBuffer: async () =>
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  } as unknown as Response;
}

describe("PRINT_MAP_USER_AGENT", () => {
  it("アプリ名と連絡先のURLを含む", () => {
    expect(PRINT_MAP_USER_AGENT).toContain("kazaguruma-transit");
    expect(PRINT_MAP_USER_AGENT).toContain("https://");
  });
});

describe("createTileFetcher", () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "print-tiles-"));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it("タイルを取得し、利用者を識別するUser-Agentを付ける", async () => {
    const seen: Array<{ uri: string; headers: unknown }> = [];
    const fetcher = createTileFetcher({
      cacheDirectory: directory,
      now: () => new Date("2026-12-01T00:00:00Z"),
      fetch: async (uri, init) => {
        seen.push({ uri, headers: init?.headers });
        return responseOf(PNG_BYTES);
      },
    });

    const bytes = await fetcher.tile(17, 116415, 51606);

    expect(bytes).toEqual(PNG_BYTES);
    expect(seen).toHaveLength(1);
    expect(seen[0].uri).toBe(
      "https://tile.openstreetmap.org/17/116415/51606.png",
    );
    expect(JSON.stringify(seen[0].headers)).toContain("kazaguruma-transit");
  });

  it("7日以内なら取得物を再利用する", async () => {
    let fetched = 0;
    const fetcher = createTileFetcher({
      cacheDirectory: directory,
      now: () => new Date("2026-12-01T00:00:00Z"),
      fetch: async () => {
        fetched += 1;
        return responseOf(PNG_BYTES);
      },
    });

    await fetcher.tile(17, 116415, 51606);
    const again = await createTileFetcher({
      cacheDirectory: directory,
      now: () => new Date("2026-12-03T00:00:00Z"),
      fetch: async () => {
        fetched += 1;
        return responseOf(Buffer.from("fresh"));
      },
    }).tile(17, 116415, 51606);

    expect(fetched).toBe(1);
    expect(again).toEqual(PNG_BYTES);
  });

  it("7日を過ぎた取得物は取り直す", async () => {
    let fetched = 0;
    const fetch = async () => {
      fetched += 1;
      return responseOf(Buffer.from(`version-${fetched}`));
    };
    await createTileFetcher({
      cacheDirectory: directory,
      now: () => new Date("2026-12-01T00:00:00Z"),
      fetch,
    }).tile(17, 116415, 51606);
    const later = await createTileFetcher({
      cacheDirectory: directory,
      now: () => new Date("2026-12-10T00:00:00Z"),
      fetch,
    }).tile(17, 116415, 51606);

    expect(fetched).toBe(2);
    expect(later).toEqual(Buffer.from("version-2"));
  });

  it("配信元が返すmax-ageを7日の下限より優先する", async () => {
    let fetched = 0;
    const fetch = async () => {
      fetched += 1;
      return responseOf(Buffer.from(`version-${fetched}`), {
        "cache-control": "max-age=1209600",
      });
    };
    await createTileFetcher({
      cacheDirectory: directory,
      now: () => new Date("2026-12-01T00:00:00Z"),
      fetch,
    }).tile(17, 116415, 51606);
    await createTileFetcher({
      cacheDirectory: directory,
      now: () => new Date("2026-12-10T00:00:00Z"),
      fetch,
    }).tile(17, 116415, 51606);

    expect(fetched).toBe(1);
  });

  it("同時に取得するタイルを4以下に限る", async () => {
    let inFlight = 0;
    let peak = 0;
    const fetcher = createTileFetcher({
      cacheDirectory: directory,
      now: () => new Date("2026-12-01T00:00:00Z"),
      fetch: async () => {
        inFlight += 1;
        peak = Math.max(peak, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 5));
        inFlight -= 1;
        return responseOf(PNG_BYTES);
      },
    });

    const requests = Array.from({ length: 12 }, (_, index) =>
      fetcher.tile(17, 116415 + index, 51606),
    );
    await Promise.all(requests);

    expect(peak).toBeLessThanOrEqual(4);
  });

  it("取得に失敗したら例外を投げる", async () => {
    const fetcher = createTileFetcher({
      cacheDirectory: directory,
      now: () => new Date("2026-12-01T00:00:00Z"),
      fetch: async () => ({ ok: false, status: 404 }) as unknown as Response,
    });

    await expect(fetcher.tile(17, 116415, 51606)).rejects.toThrow(/404/);
  });

  it("取得したタイルをキャッシュのディレクトリへ置く", async () => {
    const fetcher = createTileFetcher({
      cacheDirectory: directory,
      now: () => new Date("2026-12-01T00:00:00Z"),
      fetch: async () => responseOf(PNG_BYTES),
    });
    await fetcher.tile(17, 116415, 51606);

    const files = await readdir(directory);
    expect(files).toEqual(["17-116415-51606.png"]);
  });
});

describe("TILE_MAX_AGE_DAYS", () => {
  it("配信元の指示が読めない場合の下限が7日である", () => {
    expect(TILE_MAX_AGE_DAYS).toBe(7);
  });
});
