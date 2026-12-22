import { createHash } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { isAbsolute, join, resolve } from "node:path";

/** 生成物を使い回す上限。OSMの更新を月次で取り込む。 */
export const ARTIFACT_MAX_AGE_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 生成物の先頭に置く封筒。生成物の内容そのものではなく、いつ何から作ったかを
 * 示す。読み込み側はこの4項目がそろっていることを形式の一部として確かめる。
 */
export interface ArtifactEnvelope {
  version: number;
  generatedAt: string;
  osmExtractAt: string;
  inputsDigest: string;
}

export type ArtifactReuseReason =
  | "fresh"
  | "missing"
  | "envelope"
  | "version"
  | "age"
  | "inputs";

export interface ArtifactReuseDecision {
  reuse: boolean;
  reason: ArtifactReuseReason;
}

export interface ArtifactReuseInput {
  envelope: ArtifactEnvelope | null;
  version: number;
  inputsDigest: string;
  now: Date;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/** 封筒として読める形かを確かめる。読めない封筒は再利用しない。 */
export function isArtifactEnvelope(value: unknown): value is ArtifactEnvelope {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  if (typeof record.version !== "number" || !Number.isFinite(record.version)) {
    return false;
  }
  if (!isNonEmptyString(record.generatedAt)) {
    return false;
  }
  if (!isNonEmptyString(record.osmExtractAt)) {
    return false;
  }
  if (!isNonEmptyString(record.inputsDigest)) {
    return false;
  }
  return !Number.isNaN(Date.parse(record.generatedAt));
}

/**
 * 生成物を使い回すかを決める。条件は4つで、どれか1つでも欠ければ作り直す。
 * 生成日時と入力のダイジェストは片方だけでは足りない。入力が同じでも30日
 * 経てばOSMの更新を取り込み、入力が変われば30日を待たずに作り直す。
 */
export function artifactReuseDecision(
  input: ArtifactReuseInput,
): ArtifactReuseDecision {
  const { envelope } = input;
  if (envelope === null) {
    return { reuse: false, reason: "missing" };
  }
  if (!isArtifactEnvelope(envelope)) {
    return { reuse: false, reason: "envelope" };
  }
  if (envelope.version !== input.version) {
    return { reuse: false, reason: "version" };
  }
  const ageMs = input.now.getTime() - Date.parse(envelope.generatedAt);
  if (ageMs > ARTIFACT_MAX_AGE_DAYS * DAY_MS) {
    return { reuse: false, reason: "age" };
  }
  if (envelope.inputsDigest !== input.inputsDigest) {
    return { reuse: false, reason: "inputs" };
  }
  return { reuse: true, reason: "fresh" };
}

export interface CreateEnvelopeInput {
  version: number;
  osmExtractAt: string;
  inputsDigest: string;
  now: Date;
}

export function createArtifactEnvelope(
  input: CreateEnvelopeInput,
): ArtifactEnvelope {
  return {
    version: input.version,
    generatedAt: input.now.toISOString(),
    osmExtractAt: input.osmExtractAt,
    inputsDigest: input.inputsDigest,
  };
}

export interface DigestStop {
  id: string;
  lat: number;
  lon: number;
}

export interface DigestPlace {
  id: string;
  walkMeters?: number;
  /** 索引の要素の主張に使う。変われば索引を作り直す。 */
  osmElement?: { type: "node" | "way" | "relation"; id: number };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * 場所artifactから、入力のダイジェストに使う地点だけを取り出す。地点の
 * 徒歩距離は目録の更新でしか変わらないため、名前や写真の変化では作り直さない。
 * 形式を読めないときは`null`を返し、読めた場合とは別のダイジェストにする。
 */
export function readArtifactPlacesForDigest(
  payload: unknown,
): DigestPlace[] | null {
  if (!isRecord(payload) || !isRecord(payload.sources)) {
    return null;
  }
  const categories = payload.sources.locations;
  if (!Array.isArray(categories)) {
    return null;
  }
  const byId = new Map<string, DigestPlace>();
  for (const category of categories) {
    if (!isRecord(category) || !Array.isArray(category.locations)) {
      continue;
    }
    for (const location of category.locations) {
      if (!isRecord(location) || typeof location.id !== "string") {
        continue;
      }
      const walkMeters =
        typeof location.walkMeters === "number"
          ? location.walkMeters
          : undefined;
      const osmElement = readDigestOsmElement(location.osmElement);
      byId.set(location.id, {
        id: location.id,
        ...(walkMeters === undefined ? {} : { walkMeters }),
        ...(osmElement === undefined ? {} : { osmElement }),
      });
    }
  }
  return [...byId.values()];
}

function readDigestOsmElement(
  value: unknown,
): DigestPlace["osmElement"] {
  if (!isRecord(value)) {
    return undefined;
  }
  const type = value.type;
  const id = value.id;
  if (
    (type !== "node" && type !== "way" && type !== "relation") ||
    typeof id !== "number" ||
    !Number.isInteger(id) ||
    id <= 0
  ) {
    return undefined;
  }
  return { type, id };
}

export interface InputsDigestInput {
  stops: readonly DigestStop[];
  /** 場所artifactから読んだ地点。読めないときは`null`。 */
  places: readonly DigestPlace[] | null;
}

function compareText(first: string, second: string): number {
  return first < second ? -1 : first > second ? 1 : 0;
}

/**
 * 生成物の入力のダイジェストを作る。停留所と場所artifactの地点を、IDの順に
 * 並べてから混ぜる。並び順だけで値が変わるのを避けるため。
 */
export function inputsDigest(input: InputsDigestInput): string {
  const stops = [...input.stops]
    .map((stop) => [stop.id, stop.lat, stop.lon] as const)
    .sort((first, second) => compareText(first[0], second[0]));
  const places =
    input.places === null
      ? null
      : [...input.places]
          .map(
            (place) =>
              [
                place.id,
                place.walkMeters ?? null,
                place.osmElement === undefined
                  ? null
                  : `${place.osmElement.type}/${place.osmElement.id}`,
              ] as const,
          )
          .sort((first, second) => compareText(first[0], second[0]));
  return createHash("sha256")
    .update(JSON.stringify({ stops, places }))
    .digest("hex")
    .slice(0, 16);
}

export const DEFAULT_STATE_DIRECTORY = join("data", "state");

export interface StatePaths {
  root: string;
  walkNetwork: string;
  geocodeIndex: string;
  toilets: string;
  cache: string;
}

/**
 * 生成物と取得物の置き場所。`DATA_STATE_DIR`で差し替えられる。テストは
 * `.jest/state`、本番コンテナはボリュームを当てる。
 */
export function resolveStatePaths(options: {
  cwd: string;
  env: Record<string, string | undefined>;
}): StatePaths {
  const configured = options.env.DATA_STATE_DIR;
  const directory =
    typeof configured === "string" && configured.trim().length > 0
      ? configured
      : DEFAULT_STATE_DIRECTORY;
  const root = isAbsolute(directory)
    ? resolve(directory)
    : resolve(options.cwd, directory);
  return {
    root,
    walkNetwork: join(root, "walk-network.json"),
    geocodeIndex: join(root, "geocode-index.json"),
    toilets: join(root, "toilets.json"),
    cache: join(root, "cache"),
  };
}

export async function ensureStateDirectories(paths: StatePaths): Promise<void> {
  await mkdir(paths.cache, { recursive: true });
}
