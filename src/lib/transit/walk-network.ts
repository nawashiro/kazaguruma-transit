import { readFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";

/**
 * 徒歩ネットワークのartifactは、OSMのノードIDを鍵にして書く。内部の通し番号を
 * 使うと、ノードが1つ増えただけで以降の番号がずれ、全行が差分になる。
 *
 * エッジの長さは保存しない。両端の座標からハバーサインで求めるため、
 * 座標と長さが食い違う余地を残さない。
 *
 * version 2で階段を`steps`に持たせ、version 3で封筒を足し、version 4で坂を
 * `steep`に持たせた。封筒は先頭に置き、生成物を使い回すかを判定する。
 * 封筒を持たないartifactは受け付けない。
 */
export const WALK_NETWORK_VERSION = 4;

export const WALK_NETWORK_PATH = join("data", "state", "walk-network.json");

/**
 * 徒歩ネットワークの置き場所。索引とフォントと同じく`DATA_STATE_DIR`に従う。
 * 置き場所を分けると、準備が書いた先と実行が読む先が食い違う。
 */
export function resolveWalkNetworkPath(
  env: Record<string, string | undefined> = process.env,
  cwd: string = process.cwd(),
): string {
  const configured = env.DATA_STATE_DIR;
  const directory =
    typeof configured === "string" && configured.trim().length > 0
      ? configured
      : join("data", "state");
  return isAbsolute(directory)
    ? join(directory, "walk-network.json")
    : join(cwd, directory, "walk-network.json");
}

/** `[OSMノードID, 緯度×10^6, 経度×10^6]`。 */
export type WalkNetworkNodeRow = [number, number, number];

/** 両端のOSMノードIDの組。`a`は`b`より小さい。 */
export type WalkNetworkEdgeRow = [number, number];

export interface WalkNetworkEnvelope {
  version: number;
  generatedAt: string;
  /** 生成に使ったOSM抽出の取得日時。 */
  osmExtractAt: string;
  /** 停留所と場所artifactの地点から作った入力のダイジェスト。 */
  inputsDigest: string;
}

export interface WalkNetworkArtifact extends WalkNetworkEnvelope {
  nodes: WalkNetworkNodeRow[];
  edges: WalkNetworkEdgeRow[];
  /** 階段であるエッジ。`edges`の部分集合。 */
  steps: WalkNetworkEdgeRow[];
  /** 勾配8%超の坂を含むエッジ。`edges`の部分集合。 */
  steep: WalkNetworkEdgeRow[];
}

export interface LatLng {
  lat: number;
  lng: number;
}

/** GeoJSONと同じく [経度, 緯度] の順で持つ。 */
export type LngLat = [number, number];

export interface WalkSnap {
  /** 最寄りノードの内部番号。 */
  node: number;
  /** 点から最寄りノードまでの直線距離（キロメートル）。 */
  km: number;
}

export interface WalkGraph {
  readonly latitude: Float64Array;
  readonly longitude: Float64Array;
  readonly offsets: Int32Array;
  readonly targets: Int32Array;
  readonly weights: Float64Array;
  /** 有向エッジが階段か。両方向に同じ値が入る。 */
  readonly steps: Uint8Array;
  /** 有向エッジが勾配8%超の坂を含むか。両方向に同じ値が入る。 */
  readonly steep: Uint8Array;
  readonly indexOfId: Map<number, number>;
  readonly cells: Map<string, number[]>;
}

export interface WalkRoute {
  distanceKm: number;
  /** 起点、通過したノード、終点の順。 */
  path: LngLat[];
  /** 道の上の部分が階段を通るか。接続区間は判定に含めない。 */
  containsSteps: boolean;
  /** 道の上の部分が勾配8%超の坂を通るか。接続区間は判定に含めない。 */
  containsSteepSlope: boolean;
}

const EARTH_RADIUS_KM = 6371;
const SNAP_CELL_DEGREES = 0.001;

/**
 * 階段1本ぶんの探索上の重み（キロメートル）の既定値。同じ距離の経路が
 * あれば階段を通らない方を選ぶために足す。表示する距離には含めない。
 */
const STEPS_PENALTY_KM = 1e-6;

/** 階段の有無だけが違う経路を、距離の丸め誤差で取り違えないためのしきい値。 */
const DISTANCE_EPSILON_KM = 1e-12;

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

/** 2点間の直線距離をハバーサインでキロメートル単位で返す。 */
export function haversineKm(first: LatLng, second: LatLng): number {
  const latitudeDifference = toRadians(second.lat - first.lat);
  const longitudeDifference = toRadians(second.lng - first.lng);
  const haversineValue =
    Math.sin(latitudeDifference / 2) * Math.sin(latitudeDifference / 2) +
    Math.cos(toRadians(first.lat)) *
      Math.cos(toRadians(second.lat)) *
      Math.sin(longitudeDifference / 2) *
      Math.sin(longitudeDifference / 2);
  return (
    EARTH_RADIUS_KM *
    2 *
    Math.atan2(Math.sqrt(haversineValue), Math.sqrt(1 - haversineValue))
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function fail(message: string): never {
  throw new Error(`徒歩ネットワークの形式が不正です: ${message}`);
}

function isCoordinate(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function readNodeRow(value: unknown, index: number): WalkNetworkNodeRow {
  if (!Array.isArray(value) || value.length !== 3) {
    fail(`nodes[${index}] は [OSMノードID, 緯度, 経度] である必要があります`);
  }
  const [id, latitude, longitude] = value;
  if (!isCoordinate(id) || !Number.isInteger(id) || id <= 0) {
    fail(`nodes[${index}][0] は正の整数のOSMノードIDである必要があります`);
  }
  if (!isCoordinate(latitude) || !Number.isInteger(latitude)) {
    fail(`nodes[${index}][1] は緯度×10^6の整数である必要があります`);
  }
  if (!isCoordinate(longitude) || !Number.isInteger(longitude)) {
    fail(`nodes[${index}][2] は経度×10^6の整数である必要があります`);
  }
  return [id, latitude, longitude];
}

function readEdgeRow(
  value: unknown,
  index: number,
  known: Set<number>,
  label: string,
): WalkNetworkEdgeRow {
  if (!Array.isArray(value) || value.length !== 2) {
    fail(`${label}[${index}] は [a, b] である必要があります`);
  }
  const [a, b] = value;
  if (!isCoordinate(a) || !isCoordinate(b)) {
    fail(`${label}[${index}] の両端は数値のOSMノードIDである必要があります`);
  }
  if (!known.has(a) || !known.has(b)) {
    fail(`${label}[${index}] の端点が nodes にありません`);
  }
  if (a === b) {
    fail(`${label}[${index}] の両端が同じノードです`);
  }
  return [Math.min(a, b), Math.max(a, b)];
}

export function parseWalkNetwork(value: unknown): WalkNetworkArtifact {
  if (!isRecord(value)) {
    fail("最上位はオブジェクトである必要があります");
  }
  if (value.version !== WALK_NETWORK_VERSION) {
    fail(`version は ${WALK_NETWORK_VERSION} である必要があります`);
  }
  const envelope = readEnvelope(value);
  if (!Array.isArray(value.nodes)) {
    fail("nodes は配列である必要があります");
  }
  if (!Array.isArray(value.edges)) {
    fail("edges は配列である必要があります");
  }
  if (!Array.isArray(value.steps)) {
    fail("steps は配列である必要があります");
  }
  if (value.nodes.length === 0) {
    fail("nodes が空です");
  }
  const nodes = value.nodes.map((row, index) => readNodeRow(row, index));
  const ids = new Set<number>();
  for (const [id] of nodes) {
    if (ids.has(id)) {
      fail(`nodes に同じIDが2回現れます: ${id}`);
    }
    ids.add(id);
  }
  const edges = value.edges.map((row, index) => readEdgeRow(row, index, ids, "edges"));
  const edgeKeys = new Set(edges.map(([a, b]) => `${a}:${b}`));
  const steps = value.steps.map((row, index) => {
    const [a, b] = readEdgeRow(row, index, ids, "steps");
    if (!edgeKeys.has(`${a}:${b}`)) {
      fail(`steps[${index}] の組が edges にありません`);
    }
    return [a, b] as WalkNetworkEdgeRow;
  });
  if (!Array.isArray(value.steep)) {
    fail("steep は配列である必要があります");
  }
  const steep = value.steep.map((row, index) => {
    const [a, b] = readEdgeRow(row, index, ids, "steep");
    if (!edgeKeys.has(`${a}:${b}`)) {
      fail(`steep[${index}] の組が edges にありません`);
    }
    return [a, b] as WalkNetworkEdgeRow;
  });
  return { ...envelope, nodes, edges, steps, steep };
}

function readEnvelope(value: Record<string, unknown>): WalkNetworkEnvelope {
  for (const key of ["generatedAt", "osmExtractAt", "inputsDigest"] as const) {
    const raw = value[key];
    if (typeof raw !== "string" || raw.trim().length === 0) {
      fail(`${key} は空でない文字列である必要があります`);
    }
  }
  return {
    version: WALK_NETWORK_VERSION,
    generatedAt: value.generatedAt as string,
    osmExtractAt: value.osmExtractAt as string,
    inputsDigest: value.inputsDigest as string,
  };
}

/**
 * 1要素を1行に書き、IDの昇順に並べる。1行のJSONでは差分が全体の置換になり、
 * どの道が変わったかをレビューできない。
 */
export function serializeWalkNetwork(artifact: WalkNetworkArtifact): string {
  const nodes = [...artifact.nodes].sort((first, second) => first[0] - second[0]);
  const edges = [...artifact.edges]
    .map(([a, b]): WalkNetworkEdgeRow => [Math.min(a, b), Math.max(a, b)])
    .sort((first, second) => first[0] - second[0] || first[1] - second[1]);
  const steps = [...artifact.steps]
    .map(([a, b]): WalkNetworkEdgeRow => [Math.min(a, b), Math.max(a, b)])
    .sort((first, second) => first[0] - second[0] || first[1] - second[1]);
  const steep = [...artifact.steep]
    .map(([a, b]): WalkNetworkEdgeRow => [Math.min(a, b), Math.max(a, b)])
    .sort((first, second) => first[0] - second[0] || first[1] - second[1]);
  const nodeLines = nodes.map((row) => `    ${JSON.stringify(row)}`);
  const edgeLines = edges.map((row) => `    ${JSON.stringify(row)}`);
  const stepLines = steps.map((row) => `    ${JSON.stringify(row)}`);
  const steepLines = steep.map((row) => `    ${JSON.stringify(row)}`);
  return [
    "{",
    `  "version": ${WALK_NETWORK_VERSION},`,
    `  "generatedAt": ${JSON.stringify(artifact.generatedAt)},`,
    `  "osmExtractAt": ${JSON.stringify(artifact.osmExtractAt)},`,
    `  "inputsDigest": ${JSON.stringify(artifact.inputsDigest)},`,
    '  "nodes": [',
    nodeLines.join(",\n"),
    "  ],",
    '  "edges": [',
    edgeLines.join(",\n"),
    "  ],",
    '  "steps": [',
    stepLines.join(",\n"),
    "  ],",
    '  "steep": [',
    steepLines.join(",\n"),
    "  ]",
    "}",
    "",
  ].join("\n");
}

function toCoordinate(micro: number): number {
  return micro / 1e6;
}

function cellKey(latitude: number, longitude: number): string {
  return `${Math.floor(latitude / SNAP_CELL_DEGREES)}:${Math.floor(
    longitude / SNAP_CELL_DEGREES,
  )}`;
}

/**
 * artifactから、探索用の隣接リスト（CSR）と、最寄りノードを引くための
 * セル索引を組み立てる。ノード25,000件で60ミリ秒ほどかかるため、
 * プロセス内で1度だけ行う。
 */
export function buildWalkGraph(artifact: WalkNetworkArtifact): WalkGraph {
  const nodeCount = artifact.nodes.length;
  const latitude = new Float64Array(nodeCount);
  const longitude = new Float64Array(nodeCount);
  const indexOfId = new Map<number, number>();
  const cells = new Map<string, number[]>();

  artifact.nodes.forEach(([id, latMicro, lngMicro], index) => {
    const lat = toCoordinate(latMicro);
    const lng = toCoordinate(lngMicro);
    latitude[index] = lat;
    longitude[index] = lng;
    indexOfId.set(id, index);
    const key = cellKey(lat, lng);
    const bucket = cells.get(key);
    if (bucket === undefined) {
      cells.set(key, [index]);
    } else {
      bucket.push(index);
    }
  });

  const offsets = new Int32Array(nodeCount + 1);
  for (const [a, b] of artifact.edges) {
    offsets[(indexOfId.get(a) as number) + 1] += 1;
    offsets[(indexOfId.get(b) as number) + 1] += 1;
  }
  for (let index = 0; index < nodeCount; index += 1) {
    offsets[index + 1] += offsets[index];
  }

  const stepKeys = new Set(artifact.steps.map(([a, b]) => `${a}:${b}`));
  const steepKeys = new Set(artifact.steep.map(([a, b]) => `${a}:${b}`));
  const targets = new Int32Array(offsets[nodeCount]);
  const weights = new Float64Array(offsets[nodeCount]);
  const steps = new Uint8Array(offsets[nodeCount]);
  const steep = new Uint8Array(offsets[nodeCount]);
  const cursor = offsets.slice(0, nodeCount);
  for (const [a, b] of artifact.edges) {
    const first = indexOfId.get(a) as number;
    const second = indexOfId.get(b) as number;
    const distance = haversineKm(
      { lat: latitude[first], lng: longitude[first] },
      { lat: latitude[second], lng: longitude[second] },
    );
    const isSteps = stepKeys.has(`${a}:${b}`) ? 1 : 0;
    const isSteep = steepKeys.has(`${a}:${b}`) ? 1 : 0;
    targets[cursor[first]] = second;
    weights[cursor[first]] = distance;
    steps[cursor[first]] = isSteps;
    steep[cursor[first]] = isSteep;
    cursor[first] += 1;
    targets[cursor[second]] = first;
    weights[cursor[second]] = distance;
    steps[cursor[second]] = isSteps;
    steep[cursor[second]] = isSteep;
    cursor[second] += 1;
  }

  return {
    latitude,
    longitude,
    offsets,
    targets,
    weights,
    steps,
    steep,
    indexOfId,
    cells,
  };
}

function nodePosition(graph: WalkGraph, node: number): LatLng {
  return { lat: graph.latitude[node], lng: graph.longitude[node] };
}

/**
 * 点から最寄りノードを探す。セルの周囲を1つずつ広げ、見つかった距離より
 * 遠いセルに到達した時点で打ち切る。
 */
export function snapToNetwork(graph: WalkGraph, point: LatLng): WalkSnap {
  const row = Math.floor(point.lat / SNAP_CELL_DEGREES);
  const column = Math.floor(point.lng / SNAP_CELL_DEGREES);
  const maxRing = 32;
  let bestNode = -1;
  let bestKm = Number.POSITIVE_INFINITY;
  for (let ring = 0; ring <= maxRing; ring += 1) {
    for (let rowOffset = -ring; rowOffset <= ring; rowOffset += 1) {
      for (let columnOffset = -ring; columnOffset <= ring; columnOffset += 1) {
        if (Math.max(Math.abs(rowOffset), Math.abs(columnOffset)) !== ring) {
          continue;
        }
        const bucket = graph.cells.get(
          `${row + rowOffset}:${column + columnOffset}`,
        );
        if (bucket === undefined) {
          continue;
        }
        for (const node of bucket) {
          const distance = haversineKm(point, nodePosition(graph, node));
          if (distance < bestKm) {
            bestKm = distance;
            bestNode = node;
          }
        }
      }
    }
    // 残りのセルは最低でも ring * SNAP_CELL_DEGREES 度ぶん離れている。
    if (bestNode >= 0 && bestKm <= ring * SNAP_CELL_DEGREES * 111) {
      break;
    }
  }
  if (bestNode < 0) {
    throw new Error("徒歩ネットワークに最寄りのノードがありません");
  }
  return { node: bestNode, km: bestKm };
}

interface Heap {
  distances: number[];
  nodes: number[];
}

function heapPush(heap: Heap, distance: number, node: number): void {
  heap.distances.push(distance);
  heap.nodes.push(node);
  let index = heap.distances.length - 1;
  while (index > 0) {
    const parent = (index - 1) >> 1;
    if (heap.distances[parent] <= heap.distances[index]) {
      break;
    }
    swap(heap, parent, index);
    index = parent;
  }
}

function swap(heap: Heap, first: number, second: number): void {
  const distance = heap.distances[first];
  heap.distances[first] = heap.distances[second];
  heap.distances[second] = distance;
  const node = heap.nodes[first];
  heap.nodes[first] = heap.nodes[second];
  heap.nodes[second] = node;
}

function heapPop(heap: Heap): [number, number] {
  const distance = heap.distances[0];
  const node = heap.nodes[0];
  const lastDistance = heap.distances.pop() as number;
  const lastNode = heap.nodes.pop() as number;
  if (heap.distances.length > 0) {
    heap.distances[0] = lastDistance;
    heap.nodes[0] = lastNode;
    let index = 0;
    for (;;) {
      const left = 2 * index + 1;
      const right = left + 1;
      let smallest = index;
      if (
        left < heap.distances.length &&
        heap.distances[left] < heap.distances[smallest]
      ) {
        smallest = left;
      }
      if (
        right < heap.distances.length &&
        heap.distances[right] < heap.distances[smallest]
      ) {
        smallest = right;
      }
      if (smallest === index) {
        break;
      }
      swap(heap, smallest, index);
      index = smallest;
    }
  }
  return [distance, node];
}

export interface WalkSearchOptions {
  /** この距離を超える経路を打ち切る。省略時は無制限。 */
  limitKm?: number;
  /** 経路を復元するために直前のノードを記録する。 */
  trackPrevious?: boolean;
  /**
   * 階段1本を何キロメートルの迂回と等しいと見るか。大きいほど長い迂回を
   * してでも階段を避ける。省略時は同じ長さのタイブレークに必要な最小値。
   */
  stepPenaltyKm?: number;
  /** 階段のエッジを通らない。階段なしの経路が見つからなければ到達できない。 */
  avoidSteps?: boolean;
}

export interface WalkSearchResult {
  /** 実際に歩く距離（キロメートル）。階段のペナルティを含まない。 */
  distances: Float64Array;
  previous: Int32Array | null;
  /** 各ノードへ最短で到達する経路が階段を通るか。未到達は0。 */
  stepsOnPath: Uint8Array;
  /** 各ノードへ最短で到達する経路が坂を通るか。未到達は0。 */
  steepOnPath: Uint8Array;
}

/** 多点探索の種。`km`は種のノードまでの接続区間の距離。 */
export interface WalkSource {
  node: number;
  km: number;
}

interface RelaxedSearch {
  distances: Float64Array;
  /** 各ノードへ最短で到達する種の添字。未到達は-1。 */
  owners: Int32Array;
  /** 経路を復元するための直前ノード。記録しないときは`null`。 */
  previous: Int32Array | null;
  stepsOnPath: Uint8Array;
  steepOnPath: Uint8Array;
}

/**
 * 種のノードから全ノードへの最短経路を1回のダイクストラで求める。種への
 * 接続区間を初期距離に含めるため、返る距離は利用者の地点からの距離になる。
 * 種の距離が同じノードで競合するときは、先に現れた種を残す。
 *
 * 経路の選択は階段1本につき`options.stepPenaltyKm`（省略時は既定値）を
 * 足した費用で行う。返す`distances`は実際の距離なので、ペナルティは表示へ
 * 流れない。打ち切りも実際の距離で判定する。
 */
function relaxFromSources(
  graph: WalkGraph,
  sources: readonly WalkSource[],
  options: WalkSearchOptions,
): RelaxedSearch {
  const nodeCount = graph.latitude.length;
  const limitKm = options.limitKm ?? Number.POSITIVE_INFINITY;
  const stepPenaltyKm = options.stepPenaltyKm ?? STEPS_PENALTY_KM;
  const distances = new Float64Array(nodeCount).fill(Number.POSITIVE_INFINITY);
  const costs = new Float64Array(nodeCount).fill(Number.POSITIVE_INFINITY);
  const owners = new Int32Array(nodeCount).fill(-1);
  const previous = options.trackPrevious ? new Int32Array(nodeCount).fill(-1) : null;
  const stepsOnPath = new Uint8Array(nodeCount);
  const steepOnPath = new Uint8Array(nodeCount);
  const settled = new Uint8Array(nodeCount);
  const heap: Heap = { distances: [], nodes: [] };

  sources.forEach((source, index) => {
    if (source.km < costs[source.node]) {
      costs[source.node] = source.km;
      distances[source.node] = source.km;
      owners[source.node] = index;
      heapPush(heap, source.km, source.node);
    }
  });

  while (heap.distances.length > 0) {
    const [cost, node] = heapPop(heap);
    if (settled[node] === 1 || cost > costs[node] + DISTANCE_EPSILON_KM) {
      continue;
    }
    settled[node] = 1;
    if (distances[node] >= limitKm) {
      continue;
    }
    for (let edge = graph.offsets[node]; edge < graph.offsets[node + 1]; edge += 1) {
      if (options.avoidSteps === true && graph.steps[edge] === 1) {
        continue;
      }
      const target = graph.targets[edge];
      const nextDistance = distances[node] + graph.weights[edge];
      const nextCost =
        cost + graph.weights[edge] + stepPenaltyKm * graph.steps[edge];
      if (nextDistance > limitKm) {
        continue;
      }
      if (nextCost < costs[target] - DISTANCE_EPSILON_KM) {
        costs[target] = nextCost;
        distances[target] = nextDistance;
        owners[target] = owners[node];
        stepsOnPath[target] = graph.steps[edge] === 1 ? 1 : stepsOnPath[node];
        steepOnPath[target] = graph.steep[edge] === 1 ? 1 : steepOnPath[node];
        if (previous !== null) {
          previous[target] = node;
        }
        heapPush(heap, nextCost, target);
      }
    }
  }

  return { distances, owners, previous, stepsOnPath, steepOnPath };
}

/**
 * 1つのノードから全ノードへの最短距離を求める。停留所79件の距離は
 * この1回の結果から読めるため、停留所ごとに探索しない。
 */
export function searchFrom(
  graph: WalkGraph,
  source: number,
  options: WalkSearchOptions = {},
): WalkSearchResult {
  const { distances, previous, stepsOnPath, steepOnPath } = relaxFromSources(
    graph,
    [{ node: source, km: 0 }],
    options,
  );
  return { distances, previous, stepsOnPath, steepOnPath };
}

export interface MultiSourceSearchResult {
  distances: Float64Array;
  /** 各ノードへ最短で到達する種の添字。未到達は-1。 */
  owners: Int32Array;
  /** 各ノードへ最短で到達する経路が階段を通るか。未到達は0。 */
  stepsOnPath: Uint8Array;
  /** 各ノードへ最短で到達する経路が坂を通るか。未到達は0。 */
  steepOnPath: Uint8Array;
}

/**
 * 複数のノードを種にして、全ノードへの最短距離を1回で求める。停留所79件を
 * 種にすれば、任意の地点から最寄り停留所までの距離が1回の探索で読める。
 */
export function searchFromMany(
  graph: WalkGraph,
  sources: readonly WalkSource[],
  options: WalkSearchOptions = {},
): MultiSourceSearchResult {
  const { distances, owners, stepsOnPath, steepOnPath } = relaxFromSources(
    graph,
    sources,
    options,
  );
  return { distances, owners, stepsOnPath, steepOnPath };
}

/**
 * 2地点間の徒歩経路を返す。距離は起点から最寄りノードまでの接続区間、
 * ネットワーク上の最短距離、到着点の最寄りノードから到着点までの接続区間の和。
 * 両端の最寄りノードが同じときは、接続区間を2回足さず2地点間の直線距離にする。
 * 到達できないときは`null`を返す。
 */
export function walkRoute(
  graph: WalkGraph,
  from: LatLng,
  to: LatLng,
  options: { path?: boolean } = {},
): WalkRoute | null {
  const prepared = prepareWalkSearch(graph, from);
  return walkLeg(graph, prepared, to, options);
}

/** 起点のスナップと探索結果を、複数の到着点で使い回すためにまとめたもの。 */
export interface PreparedWalk {
  from: LatLng;
  snap: WalkSnap;
  search: WalkSearchResult;
}

/**
 * 起点から1回だけ探索し、複数の到着点までの距離を読めるようにする。
 * 停留所79件の距離を求めるのに、停留所ごとの探索をしないため。
 */
export function prepareWalkSearch(
  graph: WalkGraph,
  from: LatLng,
  options: Pick<WalkSearchOptions, "stepPenaltyKm"> = {},
): PreparedWalk {
  const snap = snapToNetwork(graph, from);
  return {
    from,
    snap,
    search: searchFrom(graph, snap.node, {
      trackPrevious: true,
      ...options,
    }),
  };
}

/**
 * 準備済みの探索から、到着点までの徒歩距離と折れ線を返す。
 *
 * 折れ線は道の上を通る部分だけで、通過したノードを起点側から順に並べる。
 * 起点と到着点から最寄りノードまでの接続区間は実在の道ではなく、地図に
 * 引くと歩ける道として読まれるため、折れ線には含めない。接続区間は距離
 * にだけ含める。両端が同じノードに接続するときは、折れ線はその1点になる。
 */
export function walkLeg(
  graph: WalkGraph,
  prepared: PreparedWalk,
  to: LatLng,
  options: { path?: boolean } = {},
): WalkRoute | null {
  const toSnap = snapToNetwork(graph, to);
  const networkKm = prepared.search.distances[toSnap.node];
  if (!Number.isFinite(networkKm)) {
    return null;
  }
  const sameNode = prepared.snap.node === toSnap.node;
  const distanceKm = sameNode
    ? haversineKm(prepared.from, to)
    : prepared.snap.km + networkKm + toSnap.km;
  const containsSteps =
    sameNode ? false : prepared.search.stepsOnPath[toSnap.node] === 1;
  const containsSteepSlope =
    sameNode ? false : prepared.search.steepOnPath[toSnap.node] === 1;
  const withPath = options.path ?? true;
  if (!withPath) {
    return { distanceKm, path: [], containsSteps, containsSteepSlope };
  }
  const previous = prepared.search.previous;
  const path: LngLat[] = [];
  let nodes: number[] = [toSnap.node];
  if (previous !== null) {
    nodes = [];
    let cursor = toSnap.node;
    while (cursor !== -1) {
      nodes.push(cursor);
      if (cursor === prepared.snap.node) {
        break;
      }
      cursor = previous[cursor];
    }
    nodes.reverse();
  }
  for (const node of nodes) {
    path.push([graph.longitude[node], graph.latitude[node]]);
  }
  return { distanceKm, path, containsSteps, containsSteepSlope };
}

/** 徒歩距離だけを返す。到達できないときは`Infinity`。 */
export function walkDistanceKm(graph: WalkGraph, from: LatLng, to: LatLng): number {
  const route = walkRoute(graph, from, to, { path: false });
  return route === null ? Number.POSITIVE_INFINITY : route.distanceKm;
}

export type WalkNetworkLoadResult =
  | { status: "success"; network: WalkGraph }
  | { status: "error"; error: Error };

export function loadWalkNetwork(
  path: string,
  readText: (target: string) => string = (target) =>
    readFileSync(target, "utf8"),
): WalkNetworkLoadResult {
  let raw: string;
  try {
    raw = readText(path);
  } catch (error) {
    return {
      status: "error",
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }
  try {
    return {
      status: "success",
      network: buildWalkGraph(parseWalkNetwork(JSON.parse(raw))),
    };
  } catch (error) {
    return {
      status: "error",
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }
}

let cachedNetwork: WalkGraph | null = null;

/**
 * プロセス内で1度だけartifactを読む。読めないときは例外を投げる。
 * 直線距離による判定へは切り替えない。切り替えると、artifactの更新漏れが
 * 精度の低い答えとして静かに現れ、気づけなくなるため。
 */
export function getWalkNetwork(
  path: string = resolveWalkNetworkPath(),
): WalkGraph {
  if (cachedNetwork !== null) {
    return cachedNetwork;
  }
  const loaded = loadWalkNetwork(path);
  if (loaded.status !== "success") {
    throw new Error(`徒歩ネットワークを読み込めません: ${loaded.error.message}`);
  }
  cachedNetwork = loaded.network;
  return cachedNetwork;
}

/** テストでcacheを持ち越さないために使う。 */
export function resetWalkNetworkCache(): void {
  cachedNetwork = null;
}
