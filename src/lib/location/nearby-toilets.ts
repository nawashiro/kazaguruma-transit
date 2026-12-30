import { readFile } from "node:fs/promises";

import { isWheelchairAccessibleToilet } from "./toilet-accessibility";
import {
  parseToiletArtifact,
  resolveToiletArtifactPath,
  type ToiletArtifact,
  type ToiletEntry,
  type ToiletOSMElement,
  type ToiletWheelchair,
} from "./toilet-artifact";
import {
  getWalkNetwork,
  haversineKm,
  searchFromMany,
  snapToNetwork,
  type LatLng,
  type WalkGraph,
  type WalkSnap,
} from "@/lib/transit/walk-network";

export const NEARBY_TOILET_MAX_WALK_METERS = 300;
const NEARBY_TOILET_MAX_WALK_KM = NEARBY_TOILET_MAX_WALK_METERS / 1000;

export interface NearbyToilet {
  element: ToiletOSMElement;
  lat: number;
  lng: number;
  name: string | null;
  distanceMeters: number;
  wheelchair: ToiletWheelchair;
  accessCustomers: boolean;
  fee: boolean;
  hasSteps: boolean;
  hasSteepSlope: boolean;
}

interface ToiletSource {
  toilet: ToiletEntry;
  node: number;
  km: number;
}

interface DistanceField {
  sources: ToiletSource[];
  byNode: Map<number, ToiletSource[]>;
  distances: Float64Array;
  owners: Int32Array;
  stepsOnPath: Uint8Array;
  steepOnPath: Uint8Array;
}

export interface ToiletIndex {
  graph: WalkGraph;
  all: DistanceField;
  accessible: DistanceField;
  accessibleStepFree: DistanceField;
}

interface ToiletCandidate {
  toilet: ToiletEntry;
  distanceKm: number;
  hasSteps: boolean;
  hasSteepSlope: boolean;
}

function isAccessible(toilet: ToiletEntry): boolean {
  return isWheelchairAccessibleToilet(toilet.wheelchair);
}

function snapToilet(
  graph: WalkGraph,
  toilet: ToiletEntry,
): ToiletSource | null {
  try {
    const snap = snapToNetwork(graph, { lat: toilet.lat, lng: toilet.lng });
    return { toilet, node: snap.node, km: snap.km };
  } catch {
    return null;
  }
}

function buildDistanceField(
  graph: WalkGraph,
  sources: ToiletSource[],
  avoidSteps: boolean,
): DistanceField {
  const byNode = new Map<number, ToiletSource[]>();
  for (const source of sources) {
    const bucket = byNode.get(source.node);
    if (bucket === undefined) {
      byNode.set(source.node, [source]);
    } else {
      bucket.push(source);
    }
  }
  const search = searchFromMany(
    graph,
    sources.map((source) => ({ node: source.node, km: source.km })),
    {
      limitKm: NEARBY_TOILET_MAX_WALK_KM + 0.001,
      ...(avoidSteps ? { avoidSteps: true } : {}),
    },
  );
  return {
    sources,
    byNode,
    distances: search.distances,
    owners: search.owners,
    stepsOnPath: search.stepsOnPath,
    steepOnPath: search.steepOnPath,
  };
}

export function buildToiletIndex(
  graph: WalkGraph,
  artifact: ToiletArtifact,
): ToiletIndex {
  const sources = artifact.toilets
    .map((toilet) => snapToilet(graph, toilet))
    .filter((source): source is ToiletSource => source !== null);
  const accessibleSources = sources.filter((source) =>
    isAccessible(source.toilet),
  );
  return {
    graph,
    all: buildDistanceField(graph, sources, false),
    accessible: buildDistanceField(graph, accessibleSources, false),
    accessibleStepFree: buildDistanceField(graph, accessibleSources, true),
  };
}

function considerCandidate(
  best: ToiletCandidate | null,
  candidate: ToiletCandidate,
): ToiletCandidate {
  if (best === null || candidate.distanceKm < best.distanceKm) {
    return candidate;
  }
  return best;
}

function nearestFromField(
  graph: WalkGraph,
  field: DistanceField,
  point: LatLng,
  snap: WalkSnap,
): ToiletCandidate | null {
  let best: ToiletCandidate | null = null;
  const sameNode = field.byNode.get(snap.node) ?? [];
  for (const source of sameNode) {
    best = considerCandidate(best, {
      toilet: source.toilet,
      distanceKm: haversineKm(point, {
        lat: source.toilet.lat,
        lng: source.toilet.lng,
      }),
      hasSteps: false,
      hasSteepSlope: false,
    });
  }

  const owner = field.owners[snap.node];
  if (owner >= 0) {
    const source = field.sources[owner];
    const networkKm = field.distances[snap.node];
    if (
      source !== undefined &&
      source.node !== snap.node &&
      Number.isFinite(networkKm)
    ) {
      best = considerCandidate(best, {
        toilet: source.toilet,
        distanceKm: snap.km + networkKm,
        hasSteps: field.stepsOnPath[snap.node] === 1,
        hasSteepSlope: field.steepOnPath[snap.node] === 1,
      });
    }
  }
  return best;
}

function withinRadius(candidate: ToiletCandidate | null): candidate is ToiletCandidate {
  return (
    candidate !== null &&
    Math.round(candidate.distanceKm * 1000) <= NEARBY_TOILET_MAX_WALK_METERS
  );
}

function sameElement(
  first: ToiletEntry,
  second: ToiletEntry,
): boolean {
  return (
    first.element.type === second.element.type &&
    first.element.id === second.element.id
  );
}

function toNearbyToilet(candidate: ToiletCandidate): NearbyToilet {
  return {
    element: candidate.toilet.element,
    lat: candidate.toilet.lat,
    lng: candidate.toilet.lng,
    name: candidate.toilet.name,
    distanceMeters: Math.round(candidate.distanceKm * 1000),
    wheelchair: candidate.toilet.wheelchair,
    accessCustomers: candidate.toilet.accessCustomers,
    fee: candidate.toilet.fee,
    hasSteps: candidate.hasSteps,
    hasSteepSlope: candidate.hasSteepSlope,
  };
}

export function findNearbyToilets(
  index: ToiletIndex,
  point: LatLng,
): NearbyToilet[] {
  let snap: WalkSnap;
  try {
    snap = snapToNetwork(index.graph, point);
  } catch {
    return [];
  }

  const nearest = nearestFromField(index.graph, index.all, point, snap);
  const nearestAccessible = nearestFromField(
    index.graph,
    index.accessible,
    point,
    snap,
  );
  const nearestStepFree = nearestFromField(
    index.graph,
    index.accessibleStepFree,
    point,
    snap,
  );

  const nearestWithin = withinRadius(nearest) ? nearest : null;
  const accessibleWithin = withinRadius(nearestStepFree)
    ? nearestStepFree
    : withinRadius(nearestAccessible)
      ? nearestAccessible
      : null;

  if (
    nearestWithin !== null &&
    accessibleWithin !== null &&
    sameElement(nearestWithin.toilet, accessibleWithin.toilet)
  ) {
    return [toNearbyToilet(accessibleWithin)];
  }

  const chosen: NearbyToilet[] = [];
  if (nearestWithin !== null) {
    chosen.push(toNearbyToilet(nearestWithin));
  }
  if (accessibleWithin !== null) {
    chosen.push(toNearbyToilet(accessibleWithin));
  }
  return chosen;
}

let cachedIndex: {
  graph: WalkGraph;
  signature: string;
  index: ToiletIndex;
} | null = null;

function artifactSignature(artifact: ToiletArtifact): string {
  return [
    artifact.version,
    artifact.generatedAt,
    artifact.osmExtractAt,
    artifact.inputsDigest,
    artifact.toilets.length,
  ].join("|");
}

export function getToiletIndex(
  graph: WalkGraph,
  artifact: ToiletArtifact,
): ToiletIndex {
  const signature = artifactSignature(artifact);
  if (
    cachedIndex !== null &&
    cachedIndex.graph === graph &&
    cachedIndex.signature === signature
  ) {
    return cachedIndex.index;
  }
  const index = buildToiletIndex(graph, artifact);
  cachedIndex = { graph, signature, index };
  return index;
}

export function resetNearbyToiletCache(): void {
  cachedIndex = null;
}

async function loadToiletArtifact(): Promise<ToiletArtifact | null> {
  try {
    const raw = await readFile(resolveToiletArtifactPath(), "utf8");
    return parseToiletArtifact(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

export interface NearbyToiletDependencies {
  loadArtifact?: () => Promise<ToiletArtifact | null>;
  getGraph?: () => WalkGraph;
}

async function loadToiletIndex(
  dependencies: NearbyToiletDependencies,
): Promise<ToiletIndex | null> {
  try {
    const artifact = await (dependencies.loadArtifact ?? loadToiletArtifact)();
    if (artifact === null) {
      return null;
    }
    const graph = (dependencies.getGraph ?? getWalkNetwork)();
    return getToiletIndex(graph, artifact);
  } catch {
    return null;
  }
}

export async function resolveNearbyToilets(
  point: LatLng,
  dependencies: NearbyToiletDependencies = {},
): Promise<NearbyToilet[]> {
  const index = await loadToiletIndex(dependencies);
  return index === null ? [] : findNearbyToilets(index, point);
}

interface RouteStopPoint {
  stopId: string;
  lat: number;
  lng: number;
}

export interface RouteToiletStop {
  stopId: string;
  stop_lat?: number;
  stop_lon?: number;
  lat?: number;
  lng?: number;
}

export interface RouteToiletTransfer {
  transferStop: {
    stopId: string;
    stopLat: number;
    stopLon: number;
  };
}

export interface RouteToiletInfo {
  type: "direct" | "transfer" | "none";
  originStop: RouteToiletStop;
  destinationStop: RouteToiletStop;
  routes: Array<{
    transfers?: RouteToiletTransfer[];
  }>;
}

export interface RouteNearbyToilets {
  origin: NearbyToilet[];
  byStopId: Record<string, NearbyToilet[]>;
  destination: NearbyToilet[];
}

function finiteCoordinate(lat: unknown, lng: unknown): { lat: number; lng: number } | null {
  if (
    typeof lat !== "number" ||
    typeof lng !== "number" ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    (lat === 0 && lng === 0)
  ) {
    return null;
  }
  return { lat, lng };
}

function routeStopPoint(stop: RouteToiletStop): RouteStopPoint | null {
  const position = finiteCoordinate(
    stop.stop_lat ?? stop.lat,
    stop.stop_lon ?? stop.lng,
  );
  if (position === null || stop.stopId.length === 0 || stop.stopId === "unknown") {
    return null;
  }
  return { stopId: stop.stopId, ...position };
}

function collectRouteStopPoints(routeInfo: RouteToiletInfo): RouteStopPoint[] {
  const points = new Map<string, RouteStopPoint>();
  const add = (point: RouteStopPoint | null): void => {
    if (point !== null && !points.has(point.stopId)) {
      points.set(point.stopId, point);
    }
  };
  add(routeStopPoint(routeInfo.originStop));
  for (const route of routeInfo.routes) {
    for (const transfer of route.transfers ?? []) {
      const position = finiteCoordinate(
        transfer.transferStop.stopLat,
        transfer.transferStop.stopLon,
      );
      if (position !== null) {
        add({ stopId: transfer.transferStop.stopId, ...position });
      }
    }
  }
  add(routeStopPoint(routeInfo.destinationStop));
  return [...points.values()];
}

export async function resolveRouteNearbyToilets(
  routeInfo: RouteToiletInfo,
  origin: LatLng,
  destination: LatLng,
  dependencies: NearbyToiletDependencies = {},
): Promise<RouteNearbyToilets> {
  if (routeInfo.type === "none") {
    return { origin: [], byStopId: {}, destination: [] };
  }
  const index = await loadToiletIndex(dependencies);
  if (index === null) {
    return { origin: [], byStopId: {}, destination: [] };
  }
  const byStopId: Record<string, NearbyToilet[]> = {};
  for (const point of collectRouteStopPoints(routeInfo)) {
    byStopId[point.stopId] = findNearbyToilets(index, point);
  }
  const originToilets =
    finiteCoordinate(origin.lat, origin.lng) === null
      ? []
      : findNearbyToilets(index, origin);
  const destinationToilets =
    finiteCoordinate(destination.lat, destination.lng) === null
      ? []
      : findNearbyToilets(index, destination);
  return { origin: originToilets, byStopId, destination: destinationToilets };
}
