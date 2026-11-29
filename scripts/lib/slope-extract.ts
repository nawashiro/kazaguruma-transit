/**
 * 道に沿った窓で勾配を測り、勾配8%超の坂を含むエッジを選ぶ。
 *
 * DEMの格子は5mで、OSMのノード間隔は1mを下回ることもある。1エッジの標高差を
 * そのまま長さで割ると、格子の段差が数百%の勾配として現れる。道に沿った
 * `SLOPE_WINDOW_METERS`の区間で平均してから判定する。
 */

/** 勾配を測る区間の長さ（メートル）。 */
export const SLOPE_WINDOW_METERS = 20;

/** 坂と判定する勾配。国交省「ほこナビ」の車いすの支障線に合わせる。 */
export const SLOPE_GRADE = 0.08;

export interface SlopeWay {
  /** 道のノードID。 */
  refs: number[];
  tags: Record<string, string>;
  /** `refs[0]`からの道のりの累計（メートル）。`refs`と同じ長さ。 */
  cumulativeMeters: number[];
}

/** 両端のOSMノードIDの組。`a`は`b`より小さい。 */
export type SlopeEdgeRow = [number, number];

export interface SlopeExtractStats {
  /** 判定の対象にした道の数。 */
  waysConsidered: number;
  /** 全長が窓に満たず判定しなかった道の数。 */
  waysTooShort: number;
  /** 標高が取れないノードを含み、判定できなかった道の数。 */
  waysWithoutElevation: number;
  /** 窓の数。 */
  windows: number;
}

export interface SlopeExtractInput {
  ways: readonly SlopeWay[];
  /** 徒歩ネットワークに残ったエッジ。これ以外は坂にしない。 */
  edges: ReadonlySet<string>;
  /** ノードの標高（メートル）。取れないときは`undefined`。 */
  elevationAt: (id: number) => number | undefined;
}

export interface SlopeExtractResult {
  /** 坂を含むエッジ。IDの昇順。 */
  steep: SlopeEdgeRow[];
  stats: SlopeExtractStats;
}

function edgeKey(a: number, b: number): string {
  return `${Math.min(a, b)}:${Math.max(a, b)}`;
}

/** 階段の道と、地表の標高を拾えない道は判定しない。 */
function isExcluded(tags: Record<string, string>): boolean {
  if (tags.highway === "steps") {
    return true;
  }
  if (tags.tunnel !== undefined && tags.tunnel !== "no") {
    return true;
  }
  return tags.bridge !== undefined && tags.bridge !== "no";
}

export function extractSteepEdges(input: SlopeExtractInput): SlopeExtractResult {
  const steepKeys = new Set<string>();
  const stats: SlopeExtractStats = {
    waysConsidered: 0,
    waysTooShort: 0,
    waysWithoutElevation: 0,
    windows: 0,
  };

  for (const way of input.ways) {
    if (isExcluded(way.tags)) {
      continue;
    }
    stats.waysConsidered += 1;

    const elevations: Array<number | undefined> = way.refs.map((id) =>
      input.elevationAt(id),
    );
    if (elevations.some((value) => value === undefined)) {
      stats.waysWithoutElevation += 1;
    }

    const distance = way.cumulativeMeters;
    const totalMeters = distance[distance.length - 1] - distance[0];
    if (totalMeters < SLOPE_WINDOW_METERS) {
      stats.waysTooShort += 1;
      continue;
    }

    for (let start = 0; start < way.refs.length - 1; start += 1) {
      let end = start + 1;
      while (
        end < way.refs.length - 1 &&
        distance[end] - distance[start] < SLOPE_WINDOW_METERS
      ) {
        end += 1;
      }
      const meters = distance[end] - distance[start];
      if (meters < SLOPE_WINDOW_METERS) {
        continue;
      }
      // 標高が取れないノードをまたぐ窓は判定しない。窓の外だけで判定できる
      // 区間は、そのまま坂として扱う。
      let hasMissing = false;
      for (let index = start; index <= end; index += 1) {
        if (elevations[index] === undefined) {
          hasMissing = true;
          break;
        }
      }
      if (hasMissing) {
        continue;
      }
      stats.windows += 1;
      const top = elevations[start] as number;
      const bottom = elevations[end] as number;
      if (Math.abs(bottom - top) / meters <= SLOPE_GRADE) {
        continue;
      }
      for (let index = start; index < end; index += 1) {
        const key = edgeKey(way.refs[index], way.refs[index + 1]);
        if (input.edges.has(key)) {
          steepKeys.add(key);
        }
      }
    }
  }

  const steep = [...steepKeys]
    .map((key): SlopeEdgeRow => {
      const [a, b] = key.split(":").map(Number);
      return [a, b];
    })
    .sort((first, second) => first[0] - second[0] || first[1] - second[1]);

  return { steep, stats };
}
