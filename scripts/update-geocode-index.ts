import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

import {
  appConfigFileName,
  resolveAppConfigEnvironment,
} from "../src/lib/config/app-config-environment";
import {
  GEOCODE_INDEX_VERSION,
  parseGeocodeIndex,
  serializeGeocodeIndex,
  type GeocodeIndex,
} from "../src/lib/location/geocode-index";
import {
  ARTIFACT_MAX_AGE_DAYS,
  artifactReuseDecision,
  createArtifactEnvelope,
  inputsDigest,
  readArtifactPlacesForDigest,
  resolveStatePaths,
} from "./lib/artifact-state";
import {
  buildGeocodeIndex,
  indexDigest,
  readArtifactNames,
  readTownBoundary,
} from "./lib/geocode-build";
import {
  readIsjBlocksFromZip,
  type IsjParseResult,
} from "./lib/isj-blocks";
import { extractOsmFeatures } from "./lib/osm-extract";
import { readOsmPbf } from "./lib/osm-pbf";

export const ISJ_URI =
  "https://nlftp.mlit.go.jp/isj/dls/data/24.0a/13101-24.0a.zip";
export const OSM_URI =
  "https://osm.download.movisda.io/admin/JP-13-latest.osm.pbf";
export const LOCATION_ARTIFACT_PATH = "public/generated/location-data.json";
export const OSM_PBF_CACHE_PATH = "data/state/cache/JP-13-latest.osm.pbf";
export const ISJ_ZIP_CACHE_PATH = "data/state/cache/13101-24.0a.zip";
export const USER_AGENT =
  "KazagurumaTransit/1.0 (+https://github.com/nawashiro/kazaguruma-transit)";

/** 索引に載せる停留所。`id`は入力のダイジェストに使う。 */
export interface StopName {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export interface UpdateGeocodeIndexOptions {
  /** OSM抽出を取得した日時。生成物の封筒へ写す。 */
  osmExtractAt: Date;
  readIsj: () => Promise<IsjParseResult>;
  openOsm: () => Promise<AsyncIterable<unknown[]>>;
  readTownGeoJson: () => Promise<unknown>;
  readLocationArtifact: () => Promise<unknown>;
  loadStops: () => Promise<StopName[]>;
  readExistingIndex: () => Promise<unknown | null>;
  writeIndex: (index: GeocodeIndex) => Promise<void>;
  now: () => Date;
  report: (message: string) => void;
}

export interface UpdateGeocodeIndexResult {
  index: GeocodeIndex;
  /** 索引の内容が前回と異なり、ファイルを書き換えたか。 */
  written: boolean;
  counts: {
    isjBlocks: number;
    boundary: number;
    artifact: number;
    stops: number;
    osm: number;
    names: number;
  };
}

export async function updateGeocodeIndex(
  options: UpdateGeocodeIndexOptions,
): Promise<UpdateGeocodeIndexResult> {
  options.report("位置参照情報を読み込んでいます");
  const isj = await options.readIsj();
  options.report(`街区 ${isj.blocks.length}件（版 ${isj.version ?? "不明"}）`);

  const [townGeoJson, locationArtifact, stops] = await Promise.all([
    options.readTownGeoJson(),
    options.readLocationArtifact(),
    options.loadStops(),
  ]);
  const boundary = readTownBoundary(townGeoJson);
  const artifactNames = readArtifactNames(locationArtifact);
  options.report(
    `町字 ${boundary.length}件、場所 ${artifactNames.length}件、停留所 ${stops.length}件`,
  );

  options.report("OSM抽出を読み込んでいます");
  const { features, stats } = await extractOsmFeatures(
    await options.openOsm(),
    boundary,
  );
  options.report(
    `OSM ${features.length}件（線形 ${stats.skippedLinear}件、町字外 ${stats.skippedOutside}件を除外）`,
  );

  const now = options.now();
  const envelope = createArtifactEnvelope({
    version: GEOCODE_INDEX_VERSION,
    osmExtractAt: options.osmExtractAt.toISOString(),
    inputsDigest: inputsDigest({
      stops: stops.map((stop) => ({
        id: stop.id,
        lat: stop.lat,
        lon: stop.lng,
      })),
      places: readArtifactPlacesForDigest(locationArtifact),
    }),
    now,
  });
  const { index, counts } = buildGeocodeIndex({
    envelope,
    isjVersion: isj.version,
    blocks: isj.blocks,
    boundary,
    artifactNames,
    stops: stops.map((stop) => ({
      name: stop.name,
      lat: stop.lat,
      lng: stop.lng,
    })),
    osm: features,
  });
  options.report(`索引 ${counts.names}件の名前を作成しました`);

  const written = await writeIfChanged(
    index,
    {
      version: GEOCODE_INDEX_VERSION,
      inputsDigest: envelope.inputsDigest,
      osmExtractAt: envelope.osmExtractAt,
    },
    options.readExistingIndex,
    options.writeIndex,
    options.report,
  );
  return {
    index,
    written,
    counts: {
      isjBlocks: isj.blocks.length,
      boundary: counts.boundary,
      artifact: counts.artifact,
      stops: counts.stops,
      osm: counts.osm,
      names: counts.names,
    },
  };
}

/**
 * 索引の内容が前回と同じなら書き換えない。生成日時だけを理由に差分を
 * 出さないため、既存索引のダイジェストと比較する。既存索引が無い、または
 * 読めない場合は、壊れたファイルを残さないよう書き換える。
 */
export async function writeIfChanged(
  index: GeocodeIndex,
  reuse: { version: number; inputsDigest: string; osmExtractAt: string },
  readExistingIndex: () => Promise<unknown | null>,
  writeIndex: (index: GeocodeIndex) => Promise<void>,
  report: (message: string) => void,
): Promise<boolean> {
  const existing = await readExistingIndex();
  if (existing !== null) {
    try {
      const parsed = parseGeocodeIndex(existing);
      const decision = artifactReuseDecision({
        envelope: parsed,
        version: reuse.version,
        inputsDigest: reuse.inputsDigest,
        osmExtractAt: reuse.osmExtractAt,
      });
      if (decision.reuse && indexDigest(parsed) === indexDigest(index)) {
        report("索引に変更はありません");
        return false;
      }
    } catch {
      report("既存の索引を読めないため、書き換えます");
    }
  }
  await writeIndex(index);
  report("索引を書き出しました");
  return true;
}

export interface EnsureOsmPbfResult {
  path: string;
  downloaded: boolean;
  /** 生成物の封筒へ写す、この抽出を取得した日時。 */
  osmExtractAt: Date;
}

/**
 * 133MBの抽出は毎回取得するには重い。取得から30日以内なら再利用し、
 * 生成物を作り直す必要があっても取り直さない。
 */
export async function ensureOsmPbf(
  targetPath: string,
  options: {
    now: () => Date;
    fetch?: (uri: string) => Promise<Response>;
    report: (message: string) => void;
  } = {
    now: () => new Date(),
    report: (message) => process.stderr.write(`${message}\n`),
  },
): Promise<EnsureOsmPbfResult> {
  const fetchOsm =
    options.fetch ??
    ((uri: string) => fetch(uri, { headers: { "User-Agent": USER_AGENT } }));
  const existing = await stat(targetPath).catch(() => null);
  if (existing !== null) {
    const ageMs = options.now().getTime() - existing.mtimeMs;
    if (ageMs <= ARTIFACT_MAX_AGE_DAYS * 24 * 60 * 60 * 1000) {
      options.report(`取得済みのOSM抽出を使います: ${targetPath}`);
      return {
        path: targetPath,
        downloaded: false,
        osmExtractAt: new Date(existing.mtimeMs),
      };
    }
  }

  options.report(`OSM抽出を取得しています: ${OSM_URI}`);
  const response = await fetchOsm(OSM_URI);
  if (!response.ok || response.body === null) {
    throw new Error(
      `OSM抽出の取得に失敗しました: ${OSM_URI} (${response.status})`,
    );
  }
  await mkdir(dirname(targetPath), { recursive: true });
  const temporaryPath = `${targetPath}.${randomUUID()}.tmp`;
  try {
    await pipeline(
      Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]),
      createWriteStream(temporaryPath),
    );
    await rename(temporaryPath, targetPath);
  } catch (error) {
    await rm(temporaryPath, { force: true }).catch(() => undefined);
    throw error;
  }
  const written = await stat(targetPath);
  return {
    path: targetPath,
    downloaded: true,
    osmExtractAt: new Date(written.mtimeMs),
  };
}

/**
 * 位置参照情報は33KBで、版は年に数回しか変わらない。起動のたびに外部へ
 * 依存しないよう、OSM抽出と同じ30日をキャッシュの期間とする。
 */
export async function ensureIsjZip(
  targetPath: string,
  options: {
    now: () => Date;
    fetch: (uri: string) => Promise<Response>;
    report: (message: string) => void;
  } = {
    now: () => new Date(),
    fetch: (uri) => fetch(uri, { headers: { "User-Agent": USER_AGENT } }),
    report: (message) => process.stderr.write(`${message}\n`),
  },
): Promise<Buffer> {
  const existing = await stat(targetPath).catch(() => null);
  if (existing !== null) {
    const ageMs = options.now().getTime() - existing.mtimeMs;
    if (ageMs <= ARTIFACT_MAX_AGE_DAYS * 24 * 60 * 60 * 1000) {
      options.report(`取得済みの位置参照情報を使います: ${targetPath}`);
      return readFile(targetPath);
    }
  }
  options.report(`位置参照情報を取得しています: ${ISJ_URI}`);
  const response = await options.fetch(ISJ_URI);
  if (!response.ok) {
    throw new Error(
      `位置参照情報の取得に失敗しました: ${ISJ_URI} (${response.status})`,
    );
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  await mkdir(dirname(targetPath), { recursive: true });
  await writeFile(targetPath, bytes);
  return bytes;
}

async function readExistingIndexFile(
  indexPath: string,
): Promise<unknown | null> {
  let raw: string;
  try {
    raw = await readFile(indexPath, "utf8");
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      (error as { code?: unknown }).code === "ENOENT"
    ) {
      return null;
    }
    throw error;
  }
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

async function readJsonFile(path: string): Promise<unknown> {
  return JSON.parse(await readFile(path, "utf8")) as unknown;
}

async function writeIndexAtomically(
  index: GeocodeIndex,
  indexPath: string,
): Promise<void> {
  const indexDirectory = dirname(indexPath);
  let temporaryPath: string | null = null;
  try {
    await mkdir(indexDirectory, { recursive: true });
    temporaryPath = resolve(
      indexDirectory,
      `.geocode-index.json.${process.pid}.${randomUUID()}.tmp`,
    );
    await writeFile(temporaryPath, serializeGeocodeIndex(index), "utf8");
    await rename(temporaryPath, indexPath);
    temporaryPath = null;
  } finally {
    if (temporaryPath !== null) {
      await rm(temporaryPath, { force: true }).catch(() => undefined);
    }
  }
}

async function loadStopsFromDatabase(): Promise<StopName[]> {
  const { prisma } = await import("../src/lib/db/prisma");
  const stops = await prisma.stop.findMany({
    select: { id: true, name: true, lat: true, lon: true },
    orderBy: { id: "asc" },
  });
  return stops.map((stop) => ({
    id: stop.id,
    name: stop.name,
    lat: stop.lat,
    lng: stop.lon,
  }));
}

export interface GeocodeIndexRunResult {
  written: boolean;
  counts: UpdateGeocodeIndexResult["counts"];
}

/**
 * コマンドと起動時の準備から呼ばれる入口。取得物は`data/state/cache/`に置き、
 * 生成物は`data/state/`へ書く。取得と生成の失敗はそのまま投げ、呼び出し側が
 * 非ゼロで止める。
 */
export async function runGeocodeIndexUpdate(options: {
  projectRoot: string;
  /** `GEOCODE_OSM_PBF`の指定。手元のPBFを使うときに、30日キャッシュを飛ばす。 */
  osmPbfOverride?: string;
  now?: () => Date;
  report?: (message: string) => void;
  /** 状態の置き場所を決める環境変数。既定は`process.env`。 */
  env?: Record<string, string | undefined>;
  /** 取得と読み込みを差し替える。試験でネットワークを使わないため。 */
  osmPbf?: { path: string; osmExtractAt: Date };
  townGeoJson?: () => Promise<unknown>;
  isjBytes?: () => Promise<Buffer>;
  readIsj?: () => Promise<IsjParseResult>;
  openOsm?: () => Promise<AsyncIterable<unknown[]>>;
  loadStops?: () => Promise<StopName[]>;
  readLocationArtifact?: () => Promise<unknown>;
}): Promise<GeocodeIndexRunResult> {
  const projectRoot = options.projectRoot;
  const now = options.now ?? (() => new Date());
  const report =
    options.report ?? ((message) => process.stderr.write(`${message}\n`));
  const paths = resolveStatePaths({
    cwd: projectRoot,
    env: options.env ?? process.env,
  });

  const appConfigPath = resolve(
    projectRoot,
    appConfigFileName(resolveAppConfigEnvironment(process.env)),
  );
  const appConfig = (await readJsonFile(appConfigPath)) as {
    townGeoJsonUri?: unknown;
  };
  if (typeof appConfig.townGeoJsonUri !== "string") {
    throw new Error("公開アプリ設定に townGeoJsonUri がありません");
  }
  const townGeoJsonUri = appConfig.townGeoJsonUri;

  const override = options.osmPbfOverride;
  const osm =
    options.osmPbf ??
    (override !== undefined && override.length > 0
      ? { path: resolve(projectRoot, override), osmExtractAt: now() }
      : await ensureOsmPbf(paths.cache + "/JP-13-latest.osm.pbf", {
          now,
          fetch: (uri) => fetch(uri, { headers: { "User-Agent": USER_AGENT } }),
          report,
        }));

  const result = await updateGeocodeIndex({
    osmExtractAt: osm.osmExtractAt,
    readIsj:
      options.readIsj ??
      (async () =>
        readIsjBlocksFromZip(
          await (options.isjBytes ??
            (() =>
              ensureIsjZip(paths.cache + "/13101-24.0a.zip", {
                now,
                fetch: (uri) =>
                  fetch(uri, { headers: { "User-Agent": USER_AGENT } }),
                report,
              })))(),
        )),
    openOsm: options.openOsm ?? (() => readOsmPbf(osm.path)),
    readTownGeoJson:
      options.townGeoJson ??
      (async () => {
        const response = await fetch(townGeoJsonUri, {
          headers: { "User-Agent": USER_AGENT },
        });
        if (!response.ok) {
          throw new Error(
            `町字GeoJSONの取得に失敗しました (${response.status})`,
          );
        }
        return response.json() as Promise<unknown>;
      }),
    readLocationArtifact:
      options.readLocationArtifact ??
      (() => readJsonFile(resolve(projectRoot, LOCATION_ARTIFACT_PATH))),
    loadStops: options.loadStops ?? loadStopsFromDatabase,
    readExistingIndex: () => readExistingIndexFile(paths.geocodeIndex),
    writeIndex: (index) => writeIndexAtomically(index, paths.geocodeIndex),
    now,
    report,
  });

  report(`索引 ${result.counts.names}件の名前、街区 ${result.counts.isjBlocks}件`);
  return { written: result.written, counts: result.counts };
}

async function runCli(): Promise<void> {
  try {
    await runGeocodeIndexUpdate({
      projectRoot: process.cwd(),
      osmPbfOverride: process.env.GEOCODE_OSM_PBF,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${detail}\n`);
    process.exitCode = 1;
  }
}

function isDirectCliInvocation(): boolean {
  const entrypoint = process.argv[1];
  return (
    typeof entrypoint === "string" &&
    basename(entrypoint) === "update-geocode-index.ts"
  );
}

if (isDirectCliInvocation()) {
  void runCli();
}
