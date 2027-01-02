import type {
  ToiletEntry,
  ToiletHostKind,
  ToiletWheelchair,
} from "../../src/lib/location/toilet-artifact";
import { boundsOfBoundary, type TownBoundary } from "./osm-extract";

export interface ToiletBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export interface ToiletExtractStats {
  nodes: number;
  ways: number;
}

export interface ToiletExtractResult {
  toilets: ToiletEntry[];
  stats: ToiletExtractStats;
}

interface RawOSMItem {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  tags?: Record<string, string>;
  refs?: number[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toTags(value: unknown): Record<string, string> {
  if (!isRecord(value)) {
    return {};
  }
  const tags: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string") {
      tags[key] = entry;
    }
  }
  return tags;
}

function toItems(chunk: unknown): RawOSMItem[] {
  if (!Array.isArray(chunk)) {
    return [];
  }
  return chunk.filter((item): item is RawOSMItem => {
    if (!isRecord(item) || typeof item.type !== "string") {
      return false;
    }
    return typeof item.id === "number" && Number.isInteger(item.id);
  });
}

function isWithinBounds(
  lat: number,
  lng: number,
  bounds: ToiletBounds | undefined,
): boolean {
  if (bounds === undefined) {
    return true;
  }
  return (
    lat >= bounds.minLat &&
    lat <= bounds.maxLat &&
    lng >= bounds.minLng &&
    lng <= bounds.maxLng
  );
}

function trimmedTag(tags: Record<string, string>, key: string): string | null {
  const value = tags[key];
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function normalizeWheelchair(
  tags: Record<string, string>,
  standalone: boolean,
): ToiletWheelchair {
  if (standalone) {
    const wheelchair = trimmedTag(tags, "wheelchair");
    if (wheelchair !== null) {
      return normalKnownWheelchair(wheelchair);
    }
  }
  const toiletsWheelchair = trimmedTag(tags, "toilets:wheelchair");
  return toiletsWheelchair === null
    ? null
    : normalKnownWheelchair(toiletsWheelchair);
}

function normalKnownWheelchair(value: string): ToiletWheelchair {
  return value === "yes" || value === "limited" || value === "no"
    ? value
    : null;
}

function hasToiletsTag(tags: Record<string, string>): boolean {
  return Object.keys(tags).some(
    (key) => key === "toilets" || key.startsWith("toilets:"),
  );
}

function isStandaloneToilet(tags: Record<string, string>): boolean {
  return tags.amenity === "toilets";
}

const PUBLIC_AMENITIES = new Set([
  "townhall",
  "library",
  "community_centre",
  "social_facility",
  "hospital",
  "clinic",
  "police",
  "fire_station",
]);

const PUBLIC_LEISURE = new Set(["sports_centre", "park"]);

function classifyHost(tags: Record<string, string>): ToiletHostKind {
  if (isStandaloneToilet(tags)) {
    return "standalone";
  }
  if (
    PUBLIC_AMENITIES.has(tags.amenity ?? "") ||
    tags.office === "government" ||
    PUBLIC_LEISURE.has(tags.leisure ?? "") ||
    tags.railway === "station" ||
    tags.public_transport === "station"
  ) {
    return "public";
  }
  if (tags.shop === "convenience") {
    return "convenience";
  }
  return "other";
}

function isToilet(tags: Record<string, string>): boolean {
  if (tags.toilets === "no" || tags.toilets === "separate") {
    return false;
  }
  return isStandaloneToilet(tags) || hasToiletsTag(tags);
}

function isExcludedAccess(
  tags: Record<string, string>,
  standalone: boolean,
): boolean {
  const access = standalone ? tags.access : tags["toilets:access"];
  return access === "private" || access === "no";
}

function toiletName(tags: Record<string, string>): string | null {
  return trimmedTag(tags, "name");
}

function toEntry(
  element: ToiletEntry["element"],
  position: { lat: number; lng: number },
  tags: Record<string, string>,
): ToiletEntry {
  const standalone = isStandaloneToilet(tags);
  const access = standalone ? tags.access : tags["toilets:access"];
  return {
    element,
    lat: position.lat,
    lng: position.lng,
    name: toiletName(tags),
    wheelchair: normalizeWheelchair(tags, standalone),
    accessCustomers: access === "customers",
    fee: (standalone ? tags.fee : tags["toilets:fee"]) === "yes",
    hostKind: classifyHost(tags),
  };
}

/**
 * OSM抽出からトイレのnodeとwayを集める。wayは構成ノードの平均点で表す。
 * 範囲を渡すと、その外にあるnodeと代表点が範囲外のwayを除く。
 */
export async function extractToilets(
  stream: AsyncIterable<unknown>,
  bounds?: ToiletBounds,
): Promise<ToiletExtractResult> {
  const nodes = new Map<number, { lat: number; lng: number }>();
  const nodeTags = new Map<number, Record<string, string>>();
  const ways = new Map<number, { refs: number[]; tags: Record<string, string> }>();

  for await (const chunk of stream) {
    for (const item of toItems(chunk)) {
      if (item.type === "node") {
        const lat = item.lat;
        const lon = item.lon;
        if (
          typeof lat !== "number" ||
          typeof lon !== "number" ||
          !Number.isFinite(lat) ||
          !Number.isFinite(lon) ||
          !isWithinBounds(lat, lon, bounds)
        ) {
          continue;
        }
        nodes.set(item.id, { lat, lng: lon });
        const tags = toTags(item.tags);
        if (isToilet(tags)) {
          nodeTags.set(item.id, tags);
        }
        continue;
      }
      if (item.type === "way") {
        const tags = toTags(item.tags);
        if (
          !isToilet(tags) ||
          !Array.isArray(item.refs) ||
          item.refs.length === 0
        ) {
          continue;
        }
        ways.set(item.id, { refs: item.refs, tags });
      }
    }
  }

  const toilets: ToiletEntry[] = [];
  let nodeCount = 0;
  for (const id of [...nodeTags.keys()].sort((a, b) => a - b)) {
    const tags = nodeTags.get(id);
    const position = nodes.get(id);
    if (
      tags === undefined ||
      position === undefined ||
      isExcludedAccess(tags, isStandaloneToilet(tags))
    ) {
      continue;
    }
    toilets.push(toEntry({ type: "node", id }, position, tags));
    nodeCount += 1;
  }

  let wayCount = 0;
  for (const id of [...ways.keys()].sort((a, b) => a - b)) {
    const way = ways.get(id);
    if (
      way === undefined ||
      isExcludedAccess(way.tags, isStandaloneToilet(way.tags))
    ) {
      continue;
    }
    let lat = 0;
    let lng = 0;
    let count = 0;
    for (const ref of way.refs) {
      const node = nodes.get(ref);
      if (node === undefined) {
        continue;
      }
      lat += node.lat;
      lng += node.lng;
      count += 1;
    }
    if (count === 0) {
      continue;
    }
    const center = { lat: lat / count, lng: lng / count };
    if (!isWithinBounds(center.lat, center.lng, bounds)) {
      continue;
    }
    toilets.push(toEntry({ type: "way", id }, center, way.tags));
    wayCount += 1;
  }

  return { toilets, stats: { nodes: nodeCount, ways: wayCount } };
}

/** 町字ポリゴンの外接矩形を、徒歩で届く余地を残して広げる。 */
export function toiletBoundsFromBoundary(
  boundary: TownBoundary[],
  marginKm = 1,
): ToiletBounds | null {
  const bounds = boundsOfBoundary(boundary);
  if (bounds === null) {
    return null;
  }
  const latMargin = marginKm / 111.195;
  const middleLat = (bounds.minLat + bounds.maxLat) / 2;
  const lngMargin =
    marginKm / (111.195 * Math.max(Math.cos((middleLat * Math.PI) / 180), 0.01));
  return {
    minLat: bounds.minLat - latMargin,
    maxLat: bounds.maxLat + latMargin,
    minLng: bounds.minLng - lngMargin,
    maxLng: bounds.maxLng + lngMargin,
  };
}
