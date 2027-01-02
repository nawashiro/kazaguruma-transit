import { isAbsolute, join } from "node:path";

export const TOILET_ARTIFACT_VERSION = 3;
export const TOILET_ARTIFACT_FILE_NAME = "toilets.json";

export type ToiletWheelchair = "yes" | "limited" | "no" | null;
export type ToiletHostKind = "standalone" | "public" | "convenience" | "other";

export interface ToiletOSMElement {
  type: "node" | "way";
  id: number;
}

export interface ToiletEntry {
  element: ToiletOSMElement;
  lat: number;
  lng: number;
  name: string | null;
  wheelchair: ToiletWheelchair;
  accessCustomers: boolean;
  fee: boolean;
  hostKind: ToiletHostKind;
}

export interface ToiletArtifact {
  version: number;
  generatedAt: string;
  osmExtractAt: string;
  inputsDigest: string;
  toilets: ToiletEntry[];
}

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fail(message: string): never {
  throw new Error(`トイレ情報の形式が不正です: ${message}`);
}

function requireString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    fail(`${field} は空でない文字列である必要があります`);
  }
  return value;
}

function requireDateString(value: unknown, field: string): string {
  const text = requireString(value, field);
  if (Number.isNaN(Date.parse(text))) {
    fail(`${field} は日時として読める文字列である必要があります`);
  }
  return text;
}

function requireFiniteNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    fail(`${field} は有限な数値である必要があります`);
  }
  return value;
}

function parseElement(value: unknown, field: string): ToiletOSMElement {
  if (!isRecord(value)) {
    fail(`${field} はオブジェクトである必要があります`);
  }
  const type = value.type;
  if (type !== "node" && type !== "way") {
    fail(`${field}.type は node または way である必要があります`);
  }
  const id = value.id;
  if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) {
    fail(`${field}.id は正の整数である必要があります`);
  }
  return { type, id };
}

function parseWheelchair(value: unknown, field: string): ToiletWheelchair {
  if (value === null) {
    return null;
  }
  if (value === "yes" || value === "limited" || value === "no") {
    return value;
  }
  fail(`${field} は yes/limited/no/null である必要があります`);
}

function parseHostKind(value: unknown, field: string): ToiletHostKind {
  if (
    value === "standalone" ||
    value === "public" ||
    value === "convenience" ||
    value === "other"
  ) {
    return value;
  }
  fail(`${field} は standalone/public/convenience/other である必要があります`);
}

function parseBoolean(value: unknown, field: string): boolean {
  if (typeof value !== "boolean") {
    fail(`${field} は真偽値である必要があります`);
  }
  return value;
}

function parseName(value: unknown, field: string): string | null {
  if (value === null) {
    return null;
  }
  if (typeof value !== "string" || value.trim().length === 0) {
    fail(`${field} は空でない文字列またはnullである必要があります`);
  }
  return value;
}

function parseEntry(value: unknown, field: string): ToiletEntry {
  if (!isRecord(value)) {
    fail(`${field} はオブジェクトである必要があります`);
  }
  const lat = requireFiniteNumber(value.lat, `${field}.lat`);
  const lng = requireFiniteNumber(value.lng, `${field}.lng`);
  if (lat < -90 || lat > 90) {
    fail(`${field}.lat は緯度の範囲内である必要があります`);
  }
  if (lng < -180 || lng > 180) {
    fail(`${field}.lng は経度の範囲内である必要があります`);
  }
  return {
    element: parseElement(value.element, `${field}.element`),
    lat,
    lng,
    name: parseName(value.name, `${field}.name`),
    wheelchair: parseWheelchair(value.wheelchair, `${field}.wheelchair`),
    accessCustomers: parseBoolean(
      value.accessCustomers,
      `${field}.accessCustomers`,
    ),
    fee: parseBoolean(value.fee, `${field}.fee`),
    hostKind: parseHostKind(value.hostKind, `${field}.hostKind`),
  };
}

export function parseToiletArtifact(value: unknown): ToiletArtifact {
  if (!isRecord(value)) {
    fail("本体はオブジェクトである必要があります");
  }
  const version = requireFiniteNumber(value.version, "version");
  if (version !== TOILET_ARTIFACT_VERSION) {
    fail(`version は ${TOILET_ARTIFACT_VERSION} である必要があります`);
  }
  const generatedAt = requireDateString(value.generatedAt, "generatedAt");
  const osmExtractAt = requireDateString(value.osmExtractAt, "osmExtractAt");
  const inputsDigest = requireString(value.inputsDigest, "inputsDigest");
  if (!Array.isArray(value.toilets)) {
    fail("toilets は配列である必要があります");
  }
  const toilets = value.toilets.map((entry, index) =>
    parseEntry(entry, `toilets[${index}]`),
  );
  const seen = new Set<string>();
  for (const entry of toilets) {
    const key = `${entry.element.type}/${entry.element.id}`;
    if (seen.has(key)) {
      fail(`toilets に同じOSM要素の重複があります: ${key}`);
    }
    seen.add(key);
  }
  return {
    version,
    generatedAt,
    osmExtractAt,
    inputsDigest,
    toilets,
  };
}

export function serializeToiletArtifact(artifact: ToiletArtifact): string {
  return JSON.stringify({
    version: artifact.version,
    generatedAt: artifact.generatedAt,
    osmExtractAt: artifact.osmExtractAt,
    inputsDigest: artifact.inputsDigest,
    toilets: artifact.toilets.map((entry) => ({
      element: {
        type: entry.element.type,
        id: entry.element.id,
      },
      lat: entry.lat,
      lng: entry.lng,
      name: entry.name,
      wheelchair: entry.wheelchair,
      accessCustomers: entry.accessCustomers,
      fee: entry.fee,
      hostKind: entry.hostKind,
    })),
  });
}

export function resolveToiletArtifactPath(
  options: {
    cwd?: string;
    env?: Record<string, string | undefined>;
  } = {},
): string {
  const env = options.env ?? process.env;
  const cwd = options.cwd ?? process.cwd();
  const configured = env.DATA_STATE_DIR;
  const directory =
    typeof configured === "string" && configured.trim().length > 0
      ? configured
      : join("data", "state");
  return isAbsolute(directory)
    ? join(directory, TOILET_ARTIFACT_FILE_NAME)
    : join(cwd, directory, TOILET_ARTIFACT_FILE_NAME);
}
