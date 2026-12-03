import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";

import {
  buildWalkNetworkArtifact,
  writeWalkNetworkIfChanged,
} from "./lib/walk-network-build";
import {
  extractWalkNetwork,
  type WalkExtractStats,
} from "./lib/osm-walk-extract";
import type { TownBoundary } from "./lib/osm-extract";
import { readOsmPbf } from "./lib/osm-pbf";
import {
  ensureOsmPbf,
  LOCATION_ARTIFACT_PATH,
  USER_AGENT,
} from "./update-geocode-index";
import {
  createArtifactEnvelope,
  inputsDigest,
  readArtifactPlacesForDigest,
  resolveStatePaths,
} from "./lib/artifact-state";
import { createDemReader, type DemReader } from "./lib/dem-tile";
import { extractSteepEdges, type SlopeExtractStats } from "./lib/slope-extract";
import { WALK_NETWORK_VERSION } from "../src/lib/transit/walk-network";

export interface WalkStop {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export interface UpdateWalkNetworkOptions {
  /** OSM抽出を取得した日時。生成物の封筒へ写す。 */
  osmExtractAt: Date;
  /** 標高タイルを読む。省略すると`cacheDirectory`から作る。 */
  dem?: DemReader;
  /** 標高タイルの取得物を置くディレクトリ。`dem`を渡すときは要らない。 */
  demCacheDirectory?: string;
  /** 生成した日時。既定は現在。 */
  now?: () => Date;
  /** 入力のダイジェスト。停留所と場所artifactの地点から作る。 */
  inputsDigest: string;
  openOsm: () => Promise<AsyncIterable<unknown[]>>;
  readBoundary: () => Promise<TownBoundary[]>;
  loadStops: () => Promise<WalkStop[]>;
  readExisting: () => Promise<string | null>;
  write: (contents: string) => Promise<void>;
  report: (message: string) => void;
}

export interface UpdateWalkNetworkResult {
  written: boolean;
  counts: {
    nodes: number;
    edges: number;
    stops: number;
    /** 坂を含むエッジの数。 */
    steep: number;
  };
  stats: WalkExtractStats;
  slopeStats: SlopeExtractStats;
}

export async function updateWalkNetwork(
  options: UpdateWalkNetworkOptions,
): Promise<UpdateWalkNetworkResult> {
  const boundary = await options.readBoundary();
  const stops = await options.loadStops();
  options.report(`町字 ${boundary.length}件、停留所 ${stops.length}件`);

  options.report("OSM抽出から歩行ネットワークを組み立てています");
  const extracted = await extractWalkNetwork(
    await options.openOsm(),
    boundary,
    stops.map((stop) => ({ lat: stop.lat, lng: stop.lng })),
  );
  options.report(
    `徒歩ネットワーク ${extracted.nodes.length}ノード、${extracted.edges.length}エッジ（連結成分 ${extracted.stats.components}件、最大 ${extracted.stats.largestComponentNodes}ノード）`,
  );

  let dem = options.dem;
  if (dem === undefined) {
    if (options.demCacheDirectory === undefined) {
      throw new Error("標高タイルの置き場所がありません");
    }
    dem = await createDemReader({
      cacheDirectory: options.demCacheDirectory,
      now: options.now ?? (() => new Date()),
      fetch: (uri) => fetch(uri, { headers: { "User-Agent": USER_AGENT } }),
      report: options.report,
    });
  }

  const elevations = new Map<number, number | undefined>();
  for (const node of extracted.nodes) {
    elevations.set(node.id, (await dem.elevationAt(node)) ?? undefined);
  }
  const slope = extractSteepEdges({
    ways: extracted.slopeWays,
    edges: new Set(extracted.edges.map((edge) => `${edge.a}:${edge.b}`)),
    elevationAt: (id) => elevations.get(id),
  });
  const missingElevation = [...elevations.values()].filter(
    (value) => value === undefined,
  ).length;
  options.report(
    `勾配8%超の坂 ${slope.steep.length}エッジ（対象 ${slope.stats.waysConsidered}道、窓 ${slope.stats.windows}件、全長20m未満 ${slope.stats.waysTooShort}道、標高が取れないノード ${missingElevation}件、取得した標高タイル ${dem.fetchedTiles}枚）`,
  );

  const artifact = buildWalkNetworkArtifact(
    {
      nodes: extracted.nodes,
      edges: extracted.edges,
      steps: extracted.steps,
      steep: slope.steep.map(([a, b]) => ({ a, b })),
    },
    {
    generatedAt: (options.now ?? (() => new Date()))().toISOString(),
    osmExtractAt: options.osmExtractAt.toISOString(),
    inputsDigest: options.inputsDigest,
  });
  const written = await writeWalkNetworkIfChanged({
    artifact,
    readExisting: options.readExisting,
    write: options.write,
    report: options.report,
  });

  return {
    written,
    counts: {
      nodes: artifact.nodes.length,
      edges: artifact.edges.length,
      stops: stops.length,
      steep: artifact.steep.length,
    },
    stats: extracted.stats,
    slopeStats: slope.stats,
  };
}

/**
 * 徒歩ネットワークは地点索引と同じ町字ポリゴンを使う。索引のboundaryは
 * 更新済みの町字GeoJSONから作られており、公開アプリ設定から取り直す
 * 必要がない。
 */
export async function readBoundaryFromGeocodeIndex(
  indexPath: string,
): Promise<TownBoundary[]> {
  const raw = await readFile(indexPath, "utf8");
  const parsed = JSON.parse(raw) as unknown;
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !Array.isArray((parsed as { boundary?: unknown }).boundary)
  ) {
    throw new Error("地点索引に boundary がありません");
  }
  return (parsed as { boundary: TownBoundary[] }).boundary;
}

async function readExistingText(path: string): Promise<string | null> {
  try {
    return await readFile(path, "utf8");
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
}

async function writeAtomically(path: string, contents: string): Promise<void> {
  const directory = dirname(path);
  let temporaryPath: string | null = null;
  try {
    await mkdir(directory, { recursive: true });
    temporaryPath = resolve(
      directory,
      `.walk-network.json.${process.pid}.${randomUUID()}.tmp`,
    );
    await writeFile(temporaryPath, contents, "utf8");
    await rename(temporaryPath, path);
    temporaryPath = null;
  } finally {
    if (temporaryPath !== null) {
      await rm(temporaryPath, { force: true }).catch(() => undefined);
    }
  }
}

async function loadStopsFromDatabase(): Promise<WalkStop[]> {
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

export interface WalkNetworkRunResult {
  written: boolean;
  counts: UpdateWalkNetworkResult["counts"];
}

/**
 * コマンドと起動時の準備から呼ばれる入口。索引と同じOSM抽出の取得物を使い、
 * 生成物は`data/state/`へ書く。取得と生成の失敗はそのまま投げる。
 */
export async function runWalkNetworkUpdate(options: {
  projectRoot: string;
  osmPbfOverride?: string;
  now?: () => Date;
  report?: (message: string) => void;
  /** 状態の置き場所を決める環境変数。既定は`process.env`。 */
  env?: Record<string, string | undefined>;
  /** 取得と読み込みを差し替える。試験でネットワークを使わないため。 */
  osmPbf?: { path: string; osmExtractAt: Date };
  openOsm?: () => Promise<AsyncIterable<unknown[]>>;
  readBoundary?: () => Promise<TownBoundary[]>;
  loadStops?: () => Promise<WalkStop[]>;
  readLocationArtifact?: () => Promise<unknown>;
  readExisting?: () => Promise<string | null>;
  write?: (contents: string) => Promise<void>;
  /** 標高タイルを読む。省略すると`data/state/cache/dem`から作る。 */
  dem?: DemReader;
}): Promise<WalkNetworkRunResult> {
  const projectRoot = options.projectRoot;
  const now = options.now ?? (() => new Date());
  const report =
    options.report ?? ((message) => process.stderr.write(`${message}\n`));
  const paths = resolveStatePaths({
    cwd: projectRoot,
    env: options.env ?? process.env,
  });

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

  const loadStops = options.loadStops ?? loadStopsFromDatabase;
  const readBoundary =
    options.readBoundary ??
    (() => readBoundaryFromGeocodeIndex(paths.geocodeIndex));
  const readExisting =
    options.readExisting ?? (() => readExistingText(paths.walkNetwork));
  const write =
    options.write ??
    ((contents: string) => writeAtomically(paths.walkNetwork, contents));

  const collectInputs = async (): Promise<{
    stops: WalkStop[];
    digest: string;
  }> => {
    const stops = await loadStops();
    const artifact = await (options.readLocationArtifact ??
      (async () =>
        JSON.parse(
          await readFile(resolve(projectRoot, LOCATION_ARTIFACT_PATH), "utf8"),
        ) as unknown))();
    const digest = inputsDigest({
      stops: stops.map((stop) => ({
        id: stop.id,
        lat: stop.lat,
        lon: stop.lng,
      })),
      places: readArtifactPlacesForDigest(artifact),
    });
    return { stops, digest };
  };

  const { stops, digest } = await collectInputs();
  const result = await updateWalkNetwork({
    osmExtractAt: osm.osmExtractAt,
    inputsDigest: digest,
    dem: options.dem,
    demCacheDirectory: `${paths.cache}/dem`,
    now,
    openOsm: options.openOsm ?? (() => readOsmPbf(osm.path)),
    readBoundary,
    loadStops: async () => stops,
    readExisting,
    write,
    report,
  });

  report(
    `徒歩ネットワーク ${result.counts.nodes}ノード、${result.counts.edges}エッジ、坂 ${result.counts.steep}エッジ（停留所 ${result.counts.stops}件）`,
  );
  return { written: result.written, counts: result.counts };
}

async function runCli(): Promise<void> {
  try {
    await runWalkNetworkUpdate({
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
    basename(entrypoint) === "update-walk-network.ts"
  );
}

if (isDirectCliInvocation()) {
  void runCli();
}
