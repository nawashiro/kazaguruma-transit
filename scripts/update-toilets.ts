import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

import {
  TOILET_ARTIFACT_VERSION,
  serializeToiletArtifact,
  type ToiletArtifact,
} from "../src/lib/location/toilet-artifact";
import {
  createArtifactEnvelope,
  inputsDigest,
  readArtifactPlacesForDigest,
  resolveStatePaths,
} from "./lib/artifact-state";
import { readOsmPbf } from "./lib/osm-pbf";
import {
  extractToilets,
  toiletBoundsFromBoundary,
} from "./lib/toilet-extract";
import type { TownBoundary } from "./lib/osm-extract";
import {
  ensureOsmPbf,
  LOCATION_ARTIFACT_PATH,
  USER_AGENT,
} from "./update-geocode-index";
import { readBoundaryFromGeocodeIndex } from "./update-walk-network";

export interface ToiletStop {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export interface UpdateToiletsOptions {
  osmExtractAt: Date;
  inputsDigest: string;
  now: () => Date;
  openOsm: () => Promise<AsyncIterable<unknown[]>>;
  readBoundary: () => Promise<TownBoundary[]>;
  readExisting: () => Promise<string | null>;
  write: (contents: string) => Promise<void>;
  report: (message: string) => void;
}

export interface UpdateToiletsResult {
  written: boolean;
  counts: {
    nodes: number;
    ways: number;
    total: number;
  };
}

/** OSM抽出からトイレの生成物を作り、内容が変わるときだけ書き出す。 */
export async function updateToilets(
  options: UpdateToiletsOptions,
): Promise<UpdateToiletsResult> {
  const boundary = await options.readBoundary();
  const bounds = toiletBoundsFromBoundary(boundary, 1);
  options.report("OSM抽出からトイレを拾っています");
  const extracted = await extractToilets(
    await options.openOsm(),
    bounds ?? undefined,
  );
  const envelope = createArtifactEnvelope({
    version: TOILET_ARTIFACT_VERSION,
    osmExtractAt: options.osmExtractAt.toISOString(),
    inputsDigest: options.inputsDigest,
    now: options.now(),
  });
  const artifact: ToiletArtifact = {
    ...envelope,
    toilets: extracted.toilets,
  };
  const serialized = serializeToiletArtifact(artifact);
  const counts = {
    nodes: extracted.stats.nodes,
    ways: extracted.stats.ways,
    total: extracted.toilets.length,
  };
  const existing = await options.readExisting();
  if (existing === serialized) {
    return { written: false, counts };
  }
  await options.write(serialized);
  return { written: true, counts };
}

export interface ToiletRunResult {
  written: boolean;
  counts: UpdateToiletsResult["counts"];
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
      `.toilets.json.${process.pid}.${randomUUID()}.tmp`,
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

async function loadStopsFromDatabase(): Promise<ToiletStop[]> {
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

/** コマンドと起動時の準備から呼ばれる入口。索引と同じOSM抽出を使う。 */
export async function runToiletUpdate(options: {
  projectRoot: string;
  now?: () => Date;
  report?: (message: string) => void;
  env?: Record<string, string | undefined>;
  osmPbf?: { path: string; osmExtractAt: Date };
  openOsm?: () => Promise<AsyncIterable<unknown[]>>;
  readBoundary?: () => Promise<TownBoundary[]>;
  loadStops?: () => Promise<ToiletStop[]>;
  readLocationArtifact?: () => Promise<unknown>;
  readExisting?: () => Promise<string | null>;
  write?: (contents: string) => Promise<void>;
}): Promise<ToiletRunResult> {
  const projectRoot = options.projectRoot;
  const now = options.now ?? (() => new Date());
  const report =
    options.report ?? ((message) => process.stderr.write(`${message}\n`));
  const paths = resolveStatePaths({
    cwd: projectRoot,
    env: options.env ?? process.env,
  });

  const osm =
    options.osmPbf ??
    (await ensureOsmPbf(paths.cache + "/JP-13-latest.osm.pbf", {
      now,
      fetch: (uri) => fetch(uri, { headers: { "User-Agent": USER_AGENT } }),
      report,
    }));

  const loadStops = options.loadStops ?? loadStopsFromDatabase;
  const readBoundary =
    options.readBoundary ??
    (() => readBoundaryFromGeocodeIndex(paths.geocodeIndex));
  const readExisting =
    options.readExisting ?? (() => readExistingText(paths.toilets));
  const write =
    options.write ??
    ((contents: string) => writeAtomically(paths.toilets, contents));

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

  const result = await updateToilets({
    osmExtractAt: osm.osmExtractAt,
    inputsDigest: digest,
    now,
    openOsm: options.openOsm ?? (() => readOsmPbf(osm.path)),
    readBoundary,
    readExisting,
    write,
    report,
  });

  report(
    `トイレ ${result.counts.total}件（node ${result.counts.nodes}件、way ${result.counts.ways}件）`,
  );
  return { written: result.written, counts: result.counts };
}
