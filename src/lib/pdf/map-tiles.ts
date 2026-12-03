/**
 * 印刷地図のタイル取得。
 *
 * 配信元の利用条件に従う。条件は次の4点で、実装はこの4点のためにある。
 * https://operations.osmfoundation.org/policies/tiles/
 *
 * 1. 利用者を識別できる`User-Agent`を送る。
 * 2. 応答のキャッシュ指示に従う。読めない場合は7日以上を下限に再利用する。
 * 3. 同時に取得するタイルを4以下にする。
 * 4. 先読みをしない。呼ばれたタイルだけを取る。
 *
 * 配信元はズーム19までしか返さず、20を要求すると400を返す。20以上の地図は
 * `map-image.ts`が19のタイルを拡大して組む。
 */

import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

export const PRINT_MAP_TILE_ORIGIN = "https://tile.openstreetmap.org";

export const PRINT_MAP_USER_AGENT =
  "kazaguruma-transit/2.3 (+https://github.com/nawashiro/kazaguruma-transit)";

/** 配信元の指示が読めない場合に取得物を再利用する日数。 */
export const TILE_MAX_AGE_DAYS = 7;

/** 同時に取得するタイルの数の上限。 */
export const TILE_CONCURRENCY = 4;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 再利用の期限を覚える索引。取得物の隣に置くとタイルの一覧が濁るため、
 * 取得物の置き場所の親に置く。
 */
const INDEX_FILE_NAME = "print-tile-cache.json";

export interface TileFetcher {
  /** タイルの画像を返す。取得できないときは例外を投げる。 */
  tile(zoom: number, x: number, y: number): Promise<Buffer>;
  /** 今回取得した枚数。 */
  readonly fetched: number;
}

export interface TileFetcherOptions {
  readonly cacheDirectory: string;
  readonly fetch: (
    uri: string,
    init?: { headers?: Record<string, string> },
  ) => Promise<Response>;
  readonly now?: () => Date;
  /** 再利用の期限を覚える索引の場所。省略時は取得物の置き場所の親に置く。 */
  readonly indexPath?: string;
}

/** `Cache-Control`の`max-age`を読む。読めなければ`null`。 */
export function maxAgeMilliseconds(header: string | null): number | null {
  if (header === null) {
    return null;
  }
  const match = /max-age\s*=\s*(\d+)/i.exec(header);
  if (match === null) {
    return null;
  }
  return Number(match[1]) * 1000;
}

function cachePath(
  directory: string,
  zoom: number,
  x: number,
  y: number,
): string {
  return join(directory, `${zoom}-${x}-${y}.png`);
}

/** 索引の形式。`{"17-116415-51606.png": {"expiresAt": "..."}}` */
interface TileIndex {
  readonly [fileName: string]: { readonly expiresAt: string };
}

async function readIndex(path: string): Promise<TileIndex> {
  const raw = await readFile(path, "utf8").catch(() => null);
  if (raw === null) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null
      ? (parsed as TileIndex)
      : {};
  } catch {
    return {};
  }
}

async function writeIndex(path: string, index: TileIndex): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(index, null, 2));
}

async function readFreshTile(
  path: string,
  expiresAt: string | undefined,
  now: Date,
): Promise<Buffer | null> {
  const info = await stat(path).catch(() => null);
  if (info === null) {
    return null;
  }
  const deadline =
    expiresAt === undefined
      ? info.mtimeMs + TILE_MAX_AGE_DAYS * DAY_MS
      : Date.parse(expiresAt);
  if (!Number.isFinite(deadline) || now.getTime() > deadline) {
    return null;
  }
  return readFile(path);
}

/**
 * タイルを取得する。取得物は`cacheDirectory`へ置き、配信元の指示に従って
 * 再利用する。同時取得は4以下に限る。1枚でも失敗すれば例外を投げる。
 */
export function createTileFetcher(options: TileFetcherOptions): TileFetcher {
  const now = options.now ?? (() => new Date());
  const indexPath =
    options.indexPath ?? join(dirname(options.cacheDirectory), INDEX_FILE_NAME);
  const inFlight = new Map<string, Promise<Buffer>>();
  let index: TileIndex | null = null;
  let fetched = 0;
  let active = 0;
  const waiting: Array<() => void> = [];

  async function loadIndex(): Promise<TileIndex> {
    if (index === null) {
      index = await readIndex(indexPath);
    }
    return index;
  }

  async function acquire(): Promise<void> {
    if (active < TILE_CONCURRENCY) {
      active += 1;
      return;
    }
    await new Promise<void>((resolve) => waiting.push(resolve));
    active += 1;
  }

  function release(): void {
    active -= 1;
    const next = waiting.shift();
    if (next !== undefined) {
      next();
    }
  }

  async function load(zoom: number, x: number, y: number): Promise<Buffer> {
    const path = cachePath(options.cacheDirectory, zoom, x, y);
    const fileName = `${zoom}-${x}-${y}.png`;
    const known = await loadIndex();
    const cached = await readFreshTile(path, known[fileName]?.expiresAt, now());
    if (cached !== null) {
      return cached;
    }

    await acquire();
    try {
      const uri = `${PRINT_MAP_TILE_ORIGIN}/${zoom}/${x}/${y}.png`;
      const response = await options.fetch(uri, {
        headers: { "user-agent": PRINT_MAP_USER_AGENT },
      });
      if (!response.ok) {
        throw new Error(`地図タイルを取得できません: ${uri} (${response.status})`);
      }
      const bytes = Buffer.from(await response.arrayBuffer());
      const maxAge = maxAgeMilliseconds(
        response.headers?.get("cache-control") ?? null,
      );
      const lifetime = maxAge ?? TILE_MAX_AGE_DAYS * DAY_MS;
      await mkdir(options.cacheDirectory, { recursive: true });
      await writeFile(path, bytes);
      const current = await loadIndex();
      index = {
        ...current,
        [fileName]: {
          expiresAt: new Date(now().getTime() + lifetime).toISOString(),
        },
      };
      await writeIndex(indexPath, index);
      fetched += 1;
      return bytes;
    } finally {
      release();
    }
  }

  return {
    async tile(zoom: number, x: number, y: number): Promise<Buffer> {
      const key = `${zoom}-${x}-${y}`;
      const running = inFlight.get(key);
      if (running !== undefined) {
        return running;
      }
      const request = load(zoom, x, y).finally(() => {
        inFlight.delete(key);
      });
      inFlight.set(key, request);
      return request;
    },
    get fetched(): number {
      return fetched;
    },
  };
}
