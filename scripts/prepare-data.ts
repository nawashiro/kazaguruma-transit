import { mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { GEOCODE_INDEX_VERSION } from "../src/lib/location/geocode-index";
import { TOILET_ARTIFACT_VERSION } from "../src/lib/location/toilet-artifact";
import { WALK_NETWORK_VERSION } from "../src/lib/transit/walk-network";
import type { TownBoundary } from "./lib/osm-extract";
import type { IsjParseResult } from "./lib/isj-blocks";
import {
  artifactReuseDecision,
  inputsDigest,
  readArtifactPlacesForDigest,
  resolveStatePaths,
  type ArtifactEnvelope,
} from "./lib/artifact-state";
import {
  ensureOsmPbf,
  LOCATION_ARTIFACT_PATH,
  runGeocodeIndexUpdate,
  type GeocodeIndexRunResult,
  type StopName,
} from "./update-geocode-index";
import type { DemReader } from "./lib/dem-tile";
import {
  runWalkNetworkUpdate,
  type WalkNetworkRunResult,
  type WalkStop,
} from "./update-walk-network";
import {
  runToiletUpdate,
  type ToiletRunResult,
} from "./update-toilets";

export type PrepareOutcome = "generated" | "reused";

export interface PrepareDataResult {
  geocodeIndex: PrepareOutcome;
  walkNetwork: PrepareOutcome;
  toilets: PrepareOutcome;
  written: {
    geocodeIndex: boolean;
    walkNetwork: boolean;
    toilets: boolean;
  };
}

export interface PrepareDataOptions {
  projectRoot: string;
  /** 条件を満たしていてもすべてを作り直す。 */
  force?: boolean;
  now?: () => Date;
  report?: (message: string) => void;
  /** 状態の置き場所を決める環境変数。既定は`process.env`。 */
  env?: Record<string, string | undefined>;
  /** 取得物。省略時は`data/state/cache`から取る。 */
  osmPbf?: { path: string; osmExtractAt: Date };
  /** OSM抽出の取得に使うfetch。省略時は環境のfetchを使う。 */
  fetch?: (uri: string) => Promise<Response>;
  readIsj?: () => Promise<IsjParseResult>;
  townGeoJson?: () => Promise<unknown>;
  openOsm?: () => Promise<AsyncIterable<unknown[]>>;
  loadStops?: () => Promise<StopName[]>;
  readLocationArtifact?: () => Promise<unknown>;
  readBoundary?: () => Promise<TownBoundary[]>;
  /** 標高タイルを読む。省略すると`data/state/cache/dem`から作る。 */
  dem?: DemReader;
}

/**
 * 封筒だけを読む。形式が壊れた生成物は「封筒なし」として扱い、作り直させる。
 * 本体の検証は生成側の`parse`に任せ、ここでは判定に要る4項目だけを見る。
 */
async function readEnvelope(path: string): Promise<ArtifactEnvelope | null> {
  let raw: string;
  try {
    raw = await readFile(path, "utf8");
  } catch {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      version:
        typeof parsed.version === "number" ? parsed.version : Number.NaN,
      generatedAt:
        typeof parsed.generatedAt === "string" ? parsed.generatedAt : "",
      osmExtractAt:
        typeof parsed.osmExtractAt === "string" ? parsed.osmExtractAt : "",
      inputsDigest:
        typeof parsed.inputsDigest === "string" ? parsed.inputsDigest : "",
    };
  } catch {
    return null;
  }
}

async function readPlaces(
  options: PrepareDataOptions,
): Promise<readonly { id: string; walkMeters?: number }[] | null> {
  try {
    const payload = await (options.readLocationArtifact ??
      (async () =>
        JSON.parse(
          await readFile(
            resolve(options.projectRoot, LOCATION_ARTIFACT_PATH),
            "utf8",
          ),
        ) as unknown))();
    return readArtifactPlacesForDigest(payload);
  } catch {
    return null;
  }
}

/**
 * OSM抽出の取得時刻を先に確定し、索引・徒歩ネットワーク・トイレ情報を
 * 再利用の条件に従って順に用意する。索引を先に作り、徒歩ネットワークが
 * 索引の町字ポリゴンを読む順序を守る。停留所と場所artifactは一度だけ読み、
 * 各ダイジェストに同じ値を使う。
 */
export async function prepareData(
  options: PrepareDataOptions,
): Promise<PrepareDataResult> {
  const now = options.now ?? (() => new Date());
  const report =
    options.report ?? ((message) => process.stderr.write(`${message}\n`));
  const paths = resolveStatePaths({
    cwd: options.projectRoot,
    env: options.env ?? process.env,
  });
  await mkdir(paths.cache, { recursive: true });

  const osm =
    options.osmPbf ??
    (await ensureOsmPbf(paths.cache + "/JP-13-latest.osm.pbf", {
      now,
      fetch: options.fetch,
      report,
    }));
  const osmExtractAt = osm.osmExtractAt.toISOString();

  const stops = await (options.loadStops ?? loadStopsFromDatabase)();
  const digest = inputsDigest({
    stops: stops.map((stop) => ({
      id: stop.id,
      lat: stop.lat,
      lon: stop.lng,
    })),
    places: await readPlaces(options),
  });

  const [indexEnvelope, walkEnvelope, toiletEnvelope] = await Promise.all([
    readEnvelope(paths.geocodeIndex),
    readEnvelope(paths.walkNetwork),
    readEnvelope(paths.toilets),
  ]);
  const indexDecision = artifactReuseDecision({
    envelope: indexEnvelope,
    version: GEOCODE_INDEX_VERSION,
    inputsDigest: digest,
    osmExtractAt,
  });
  const walkDecision = artifactReuseDecision({
    envelope: walkEnvelope,
    version: WALK_NETWORK_VERSION,
    inputsDigest: digest,
    osmExtractAt,
  });
  const toiletDecision = artifactReuseDecision({
    envelope: toiletEnvelope,
    version: TOILET_ARTIFACT_VERSION,
    inputsDigest: digest,
    osmExtractAt,
  });

  let index: GeocodeIndexRunResult | null = null;
  if (options.force === true || !indexDecision.reuse) {
    report(
      options.force === true
        ? "地点索引を作り直します（--force）"
        : `地点索引を作り直します（${indexDecision.reason}）`,
    );
    index = await runGeocodeIndexUpdate({
      projectRoot: options.projectRoot,
      env: options.env,
      now,
      report,
      osmPbf: osm,
      readIsj: options.readIsj,
      townGeoJson: options.townGeoJson,
      openOsm: options.openOsm,
      loadStops: async () => stops,
      readLocationArtifact:
        options.readLocationArtifact ??
        (async () =>
          JSON.parse(
            await readFile(
              resolve(options.projectRoot, LOCATION_ARTIFACT_PATH),
              "utf8",
            ),
          ) as unknown),
    });
  } else {
    report(`地点索引を使い回します（${indexDecision.reason}）`);
  }

  let walk: WalkNetworkRunResult | null = null;
  if (options.force === true || !walkDecision.reuse) {
    report(
      options.force === true
        ? "徒歩ネットワークを作り直します（--force）"
        : `徒歩ネットワークを作り直します（${walkDecision.reason}）`,
    );
    walk = await runWalkNetworkUpdate({
      projectRoot: options.projectRoot,
      env: options.env,
      now,
      report,
      osmPbf: osm,
      openOsm: options.openOsm,
      readBoundary: options.readBoundary,
      dem: options.dem,
      loadStops: async () =>
        stops.map(
          (stop): WalkStop => ({
            id: stop.id,
            name: stop.name,
            lat: stop.lat,
            lng: stop.lng,
          }),
        ),
      readLocationArtifact:
        options.readLocationArtifact ??
        (async () =>
          JSON.parse(
            await readFile(
              resolve(options.projectRoot, LOCATION_ARTIFACT_PATH),
              "utf8",
            ),
          ) as unknown),
      readExisting: async () => null,
    });
  } else {
    report(`徒歩ネットワークを使い回します（${walkDecision.reason}）`);
  }

  let toilets: ToiletRunResult | null = null;
  if (options.force === true || !toiletDecision.reuse) {
    report(
      options.force === true
        ? "トイレ情報を作り直します（--force）"
        : `トイレ情報を作り直します（${toiletDecision.reason}）`,
    );
    toilets = await runToiletUpdate({
      projectRoot: options.projectRoot,
      env: options.env,
      now,
      report,
      osmPbf: osm,
      openOsm: options.openOsm,
      readBoundary: options.readBoundary,
      loadStops: async () =>
        stops.map(
          (stop): WalkStop => ({
            id: stop.id,
            name: stop.name,
            lat: stop.lat,
            lng: stop.lng,
          }),
        ),
      readLocationArtifact:
        options.readLocationArtifact ??
        (async () =>
          JSON.parse(
            await readFile(
              resolve(options.projectRoot, LOCATION_ARTIFACT_PATH),
              "utf8",
            ),
          ) as unknown),
      readExisting: async () => null,
    });
  } else {
    report(`トイレ情報を使い回します（${toiletDecision.reason}）`);
  }

  return {
    geocodeIndex: index === null ? "reused" : "generated",
    walkNetwork: walk === null ? "reused" : "generated",
    toilets: toilets === null ? "reused" : "generated",
    written: {
      geocodeIndex: index?.written ?? false,
      walkNetwork: walk?.written ?? false,
      toilets: toilets?.written ?? false,
    },
  };
}

async function loadStopsFromDatabase(): Promise<StopName[]> {
  const { prisma } = await import("../src/lib/db/prisma");
  const rows = await prisma.stop.findMany({
    select: { id: true, name: true, lat: true, lon: true },
    orderBy: { id: "asc" },
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    lat: row.lat,
    lng: row.lon,
  }));
}

function isDirectCliInvocation(): boolean {
  const entrypoint = process.argv[1];
  return (
    typeof entrypoint === "string" &&
    entrypoint.endsWith("prepare-data.ts")
  );
}

async function runCli(): Promise<void> {
  try {
    await prepareData({
      projectRoot: process.cwd(),
      force: process.argv.includes("--force"),
      report: (message) => process.stderr.write(`${message}\n`),
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${detail}\n`);
    process.exitCode = 1;
  }
}

if (isDirectCliInvocation()) {
  void runCli();
}
