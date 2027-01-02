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

/**
 * 配信元が返すタイルの最大のズーム。
 * https://operations.osmfoundation.org/policies/tiles/ の配布元は19で止まり、
 * 20を要求すると400を返す。
 */
export const TILE_MAX_ZOOM = 19;

/**
 * 表示するズームの上限。配信元の上限の1段上にあたる。タイルの拡大を2倍までに
 * とどめる値で、4倍まで拡大すると注記の輪郭がつぶれて判読できない。
 */
export const MAX_DISPLAY_ZOOM = TILE_MAX_ZOOM + 1;

/** Webメルカトルが表せる緯度の上限。 */
const MAX_LATITUDE = 85.05112878;

/** タイルが写す範囲に、地点を収めるための余白の比率。 */
const FIT_MARGIN = 0.9;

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

export interface MapPixelExtent {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface MapContentExtent {
  readonly point: LngLat;
  readonly box: MapPixelExtent;
}

export interface MapViewportOptions {
  /** 地点ごとに描く図形の、地点からの画素の張り出し。 */
  readonly extents?: readonly MapContentExtent[];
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
 * 与えた地点が枠に収まる最大のズームを選ぶ。地点の広がりが枠の9割を占める
 * まで寄せる。
 *
 * ズームは整数に丸めない。丸めると、地点の広がりが枠に収まる1段手前の
 * ズームまで引き、周囲の不要な街区が紙面の大半を占める。タイルを選ぶ段で
 * だけ整数へ丸める。
 */
export function chooseZoom(
  points: readonly LngLat[],
  width: number,
  height: number,
): number {
  if (points.length === 0) {
    return MIN_ZOOM;
  }
  const latitudes = points.map(([, latitude]) => latitude);
  const longitudes = points.map(([longitude]) => longitude);
  const west = Math.min(...longitudes);
  const east = Math.max(...longitudes);
  const south = Math.min(...latitudes);
  const north = Math.max(...latitudes);

  const [left, top] = lngLatToWorldPixel([west, north], 0);
  const [right, bottom] = lngLatToWorldPixel([east, south], 0);
  const spanX = Math.abs(right - left);
  const spanY = Math.abs(bottom - top);
  const fits = [
    spanX > 0 ? Math.log2((FIT_MARGIN * width) / spanX) : Number.POSITIVE_INFINITY,
    spanY > 0 ? Math.log2((FIT_MARGIN * height) / spanY) : Number.POSITIVE_INFINITY,
  ];
  const fit = Math.min(...fits);
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_DISPLAY_ZOOM, fit));
  return Math.floor(zoom * 1000) / 1000;
}

interface ContentBounds {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

function contentBounds(
  points: readonly LngLat[],
  extents: readonly MapContentExtent[],
  zoom: number,
): ContentBounds {
  const anchors = [...points, ...extents.map((extent) => extent.point)];
  const pixels = anchors.map((point) => lngLatToWorldPixel(point, zoom));
  let minX = Math.min(...pixels.map(([x]) => x));
  let minY = Math.min(...pixels.map(([, y]) => y));
  let maxX = Math.max(...pixels.map(([x]) => x));
  let maxY = Math.max(...pixels.map(([, y]) => y));
  for (const extent of extents) {
    const [x, y] = lngLatToWorldPixel(extent.point, zoom);
    minX = Math.min(minX, x + extent.box.left);
    minY = Math.min(minY, y + extent.box.top);
    maxX = Math.max(maxX, x + extent.box.right);
    maxY = Math.max(maxY, y + extent.box.bottom);
  }
  return { minX, minY, maxX, maxY };
}

function fitsWithExtents(
  points: readonly LngLat[],
  extents: readonly MapContentExtent[],
  width: number,
  height: number,
  zoom: number,
): boolean {
  const bounds = contentBounds(points, extents, zoom);
  return (
    bounds.maxX - bounds.minX <= FIT_MARGIN * width &&
    bounds.maxY - bounds.minY <= FIT_MARGIN * height
  );
}

function chooseZoomWithExtents(
  points: readonly LngLat[],
  extents: readonly MapContentExtent[],
  width: number,
  height: number,
): number {
  if (!fitsWithExtents(points, extents, width, height, MIN_ZOOM)) {
    return MIN_ZOOM;
  }
  if (fitsWithExtents(points, extents, width, height, MAX_DISPLAY_ZOOM)) {
    return MAX_DISPLAY_ZOOM;
  }
  let low = MIN_ZOOM;
  let high = MAX_DISPLAY_ZOOM;
  for (let index = 0; index < 20; index += 1) {
    const middle = (low + high) / 2;
    if (fitsWithExtents(points, extents, width, height, middle)) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return Math.floor(low * 1000) / 1000;
}

/** 与えた地点のすべてを含む枠を返す。 */
export function mapViewport(
  points: readonly LngLat[],
  size: { width: number; height: number },
  options: MapViewportOptions = {},
): MapViewport {
  const { width, height } = size;
  const extents = options.extents ?? [];
  if (extents.length > 0) {
    const zoom = chooseZoomWithExtents(points, extents, width, height);
    const bounds = contentBounds(points, extents, zoom);
    return {
      zoom,
      width,
      height,
      left: (bounds.minX + bounds.maxX) / 2 - width / 2,
      top: (bounds.minY + bounds.maxY) / 2 - height / 2,
      centerX: (bounds.minX + bounds.maxX) / 2,
      centerY: (bounds.minY + bounds.maxY) / 2,
    };
  }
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
