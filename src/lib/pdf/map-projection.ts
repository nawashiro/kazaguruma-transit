/**
 * 地図の投影と表示範囲。投影はWebメルカトルで、地図タイルと同じ式を使う。
 * 出典: https://wiki.openstreetmap.org/wiki/Slippy_map_tilenames
 */

/** タイルの一辺の画素。ラスタタイルの配布元が256を使う。 */
export const TILE_SIZE = 256;

/**
 * 紙面の地図に使う画素の幅。紙面の枠の幅と組み合わせて、およそ200dpi相当に
 * なる値。高さは枠の縦横比から導く。
 */
export const MAP_PIXEL_WIDTH = 1536;

/** 地図の縮尺の範囲。これより広げると街区が読めず、狭めると地点が入らない。 */
export const MIN_ZOOM = 12;
export const MAX_ZOOM = 19;

/** Webメルカトルが表せる緯度の上限。 */
const MAX_LATITUDE = 85.05112878;

/** 地点が近いときに、街区が読める広がりを残す距離（メートル）。 */
export const MIN_SPAN_METERS = 200;

/** タイルが写す範囲に、地点を収めるための余白の比率。 */
const FIT_MARGIN = 0.8;

/** GeoJSONと同じく [経度, 緯度] の順。 */
export type LngLat = readonly [number, number];

export interface MapViewport {
  readonly zoom: number;
  readonly width: number;
  readonly height: number;
  /** 枠の左上の世界画素。 */
  readonly left: number;
  readonly top: number;
  readonly centerX: number;
  readonly centerY: number;
}

export interface TileRange {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  readonly count: number;
}

function clampLatitude(latitude: number): number {
  return Math.max(-MAX_LATITUDE, Math.min(MAX_LATITUDE, latitude));
}

/** 緯度経度を、ズーム`zoom`の世界画素へ移す。 */
export function lngLatToWorldPixel(
  point: LngLat,
  zoom: number,
): [number, number] {
  const scale = TILE_SIZE * 2 ** zoom;
  const [longitude, latitude] = point;
  const latitudeRadians = (clampLatitude(latitude) * Math.PI) / 180;
  const x = ((longitude + 180) / 360) * scale;
  const y =
    (0.5 -
      Math.log(
        (1 + Math.sin(latitudeRadians)) / (1 - Math.sin(latitudeRadians)),
      ) /
        (4 * Math.PI)) *
    scale;
  return [x, y];
}

/** 世界画素を緯度経度へ戻す。 */
export function worldPixelToLngLat(
  pixel: readonly [number, number],
  zoom: number,
): [number, number] {
  const scale = TILE_SIZE * 2 ** zoom;
  const [x, y] = pixel;
  const longitude = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const latitude = (180 / Math.PI) * Math.atan(Math.sinh(n));
  return [longitude, latitude];
}

/**
 * 与えた地点が枠に収まる最大のズームを選ぶ。地点が近いときは、街区が読める
 * 広がりを残すため、枠の短い辺が`MIN_SPAN_METERS`を下回るズームにしない。
 */
export function chooseZoom(
  points: readonly LngLat[],
  width: number,
  height: number,
): number {
  const spanLimit = maximumZoomForSpan(points, width, height);
  if (points.length === 0) {
    return spanLimit;
  }
  const latitudes = points.map(([, latitude]) => latitude);
  const longitudes = points.map(([longitude]) => longitude);
  const north = Math.max(...latitudes);
  const south = Math.min(...latitudes);
  const west = Math.min(...longitudes);
  const east = Math.max(...longitudes);

  for (let zoom = MAX_ZOOM; zoom > MIN_ZOOM; zoom -= 1) {
    const [left, top] = lngLatToWorldPixel([west, north], zoom);
    const [right, bottom] = lngLatToWorldPixel([east, south], zoom);
    const spanX = Math.abs(right - left);
    const spanY = Math.abs(bottom - top);
    if (spanX <= FIT_MARGIN * width && spanY <= FIT_MARGIN * height) {
      return Math.min(zoom, spanLimit);
    }
  }
  return Math.min(MAX_ZOOM, spanLimit);
}

/**
 * 枠の短い辺が200メートルを下回らない最大のズーム。地点の広がりが200
 * メートルを超える場合も、地点の全体が枠に入ることを優先する。
 */
function maximumZoomForSpan(
  points: readonly LngLat[],
  width: number,
  height: number,
): number {
  const latitudes = points.map(([, latitude]) => latitude);
  const centerLatitude =
    latitudes.length === 0
      ? 0
      : (Math.max(...latitudes) + Math.min(...latitudes)) / 2;
  const shortSide = Math.max(1, Math.min(width, height));
  const requiredMetersPerPixel = MIN_SPAN_METERS / (FIT_MARGIN * shortSide);
  const metersPerPixelAtZoomZero =
    156_543.03392 * Math.cos((centerLatitude * Math.PI) / 180);
  const zoom = Math.floor(
    Math.log2(metersPerPixelAtZoomZero / requiredMetersPerPixel),
  );
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
}

/** 与えた地点のすべてを含む枠を返す。 */
export function mapViewport(
  points: readonly LngLat[],
  size: { width: number; height: number },
): MapViewport {
  const { width, height } = size;
  const zoom = chooseZoom(points, width, height);
  const safePoints =
    points.length === 0 ? ([[0, 0]] as const as readonly LngLat[]) : points;
  const pixels = safePoints.map((point) => lngLatToWorldPixel(point, zoom));
  const xs = pixels.map(([x]) => x);
  const ys = pixels.map(([, y]) => y);
  const centerX = (Math.min(...xs) + Math.max(...xs)) / 2;
  const centerY = (Math.min(...ys) + Math.max(...ys)) / 2;
  return {
    zoom,
    width,
    height,
    left: centerX - width / 2,
    top: centerY - height / 2,
    centerX,
    centerY,
  };
}

/**
 * 紙面の枠の縦横比に合わせた画素の寸法を返す。Webメルカトルは1画素が東西でも
 * 南北でも同じ距離なので、画素の縦横比を枠の縦横比から外すと距離が歪む。
 */
export function mapPixelSize(frame: {
  readonly width: number;
  readonly height: number;
}): { width: number; height: number } {
  const width = MAP_PIXEL_WIDTH;
  const usable =
    Number.isFinite(frame.width) &&
    frame.width > 0 &&
    Number.isFinite(frame.height) &&
    frame.height > 0;
  const ratio = usable ? frame.height / frame.width : 1;
  return { width, height: Math.max(1, Math.round(width * ratio)) };
}

/** 枠を覆うタイルの範囲。世界の端を越えない。 */
export function tileRange(viewport: MapViewport): TileRange {
  const maxIndex = 2 ** viewport.zoom;
  const clamp = (value: number) =>
    Math.max(0, Math.min(maxIndex - 1, value));
  const x0 = clamp(Math.floor(viewport.left / TILE_SIZE));
  const y0 = clamp(Math.floor(viewport.top / TILE_SIZE));
  const x1 = clamp(
    Math.floor((viewport.left + viewport.width - 1) / TILE_SIZE),
  );
  const y1 = clamp(
    Math.floor((viewport.top + viewport.height - 1) / TILE_SIZE),
  );
  return {
    x0,
    y0,
    x1,
    y1,
    count: (x1 - x0 + 1) * (y1 - y0 + 1),
  };
}

/** 枠の中の画素へ移す。 */
export function projectToViewport(
  viewport: MapViewport,
  point: LngLat,
): [number, number] {
  const [x, y] = lngLatToWorldPixel(point, viewport.zoom);
  return [x - viewport.left, y - viewport.top];
}
