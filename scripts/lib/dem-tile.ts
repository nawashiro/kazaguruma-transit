/**
 * 国土地理院の標高タイル（PNG形式）を読むための純粋な計算。
 * 画素から標高への復号と欠測の扱いは公表仕様に従う。
 * https://maps.gsi.go.jp/development/demtile.html
 */

export interface LatLng {
  lat: number;
  lng: number;
}

export interface DemTile {
  x: number;
  y: number;
}

/** 欠測を表す画素値（2^23）。 */
export const DEM_NO_DATA = 0x800000;

const TILE_SIZE = 256;
const EARTH_CIRCUMFERENCE_DEGREES = 360;

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

export function demTileOf(point: LatLng, zoom: number): DemTile {
  const count = 2 ** zoom;
  const x = Math.floor(
    ((point.lng + EARTH_CIRCUMFERENCE_DEGREES / 2) /
      EARTH_CIRCUMFERENCE_DEGREES) *
      count,
  );
  const latitudeRadians = toRadians(point.lat);
  const y = Math.floor(
    ((1 -
      Math.log(
        Math.tan(latitudeRadians) + 1 / Math.cos(latitudeRadians),
      ) /
        Math.PI) /
      2) *
      count,
  );
  return { x, y };
}

export function demPixelOf(
  point: LatLng,
  tile: DemTile,
  zoom: number,
): { x: number; y: number } {
  const count = 2 ** zoom;
  const west = (tile.x / count) * EARTH_CIRCUMFERENCE_DEGREES - 180;
  const east = ((tile.x + 1) / count) * EARTH_CIRCUMFERENCE_DEGREES - 180;
  const north =
    (Math.atan(Math.sinh(Math.PI * (1 - (2 * tile.y) / count))) * 180) /
    Math.PI;
  const south =
    (Math.atan(Math.sinh(Math.PI * (1 - (2 * (tile.y + 1)) / count))) * 180) /
    Math.PI;
  const fx = ((point.lng - west) / (east - west)) * TILE_SIZE;
  const fy = ((north - point.lat) / (north - south)) * TILE_SIZE;
  return {
    x: Math.min(TILE_SIZE - 1, Math.max(0, Math.floor(fx))),
    y: Math.min(TILE_SIZE - 1, Math.max(0, Math.floor(fy))),
  };
}

/**
 * 画素値を標高（メートル）へ復号する。`x`が2^23なら欠測、2^23を超えるときは
 * 2^24からの差が負の標高になる。
 */
export function decodeDemValue(
  red: number,
  green: number,
  blue: number,
): number | null {
  const value = red * 65536 + green * 256 + blue;
  if (value === DEM_NO_DATA) {
    return null;
  }
  if (value > DEM_NO_DATA) {
    return (value - 0x1000000) / 100;
  }
  return value / 100;
}

/** 5mメッシュ。ズームレベル15。 */
const FIVE_METER_TILE = "dem5a_png";
const FIVE_METER_ZOOM = 15;
/** 10mメッシュ。ズームレベル15を配信しないため14で読む。 */
const TEN_METER_TILE = "dem_png";
const TEN_METER_ZOOM = 14;

/** 取得物を再利用する上限。OSM抽出と同じ30日にそろえる。 */
const DEM_CACHE_MAX_AGE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

const DEM_TILE_ORIGIN = "https://cyberjapandata.gsi.go.jp/xyz";

export interface DemTileImage {
  width: number;
  height: number;
  channels: number;
  data: Uint8Array;
}

export interface DemReaderOptions {
  /** 取得物を置くディレクトリ。 */
  cacheDirectory: string;
  now: () => Date;
  fetch: (uri: string) => Promise<Response>;
  /** PNGを生の画素へ復号する。省略時は`sharp`を使う。 */
  decodePng?: (bytes: Buffer) => Promise<DemTileImage>;
  report: (message: string) => void;
}

export interface DemReader {
  /** 点の標高（メートル）。どちらのメッシュにも値がないときは`null`。 */
  elevationAt(point: LatLng): Promise<number | null>;
  /** 取得したタイルの数。生成の報告に使う。 */
  readonly fetchedTiles: number;
}

async function decodePngWithSharp(bytes: Buffer): Promise<DemTileImage> {
  const { default: sharp } = await import("sharp");
  const { data, info } = await sharp(bytes).raw().toBuffer({
    resolveWithObject: true,
  });
  return {
    width: info.width,
    height: info.height,
    channels: info.channels,
    data,
  };
}

async function readCachedTile(
  path: string,
  now: Date,
): Promise<Buffer | null> {
  const { readFile, stat } = await import("node:fs/promises");
  const info = await stat(path).catch(() => null);
  if (info === null) {
    return null;
  }
  if (now.getTime() - info.mtimeMs > DEM_CACHE_MAX_AGE_DAYS * DAY_MS) {
    return null;
  }
  return readFile(path);
}

/**
 * 標高タイルを読む。取得物は`cacheDirectory`へ置き、30日以内なら再利用する。
 * 5mメッシュに値がない点だけ10mメッシュを読む。取得に失敗したときは例外を
 * 投げ、呼び出し側の生成を止める。
 */
export async function createDemReader(
  options: DemReaderOptions,
): Promise<DemReader> {
  const { mkdir, writeFile } = await import("node:fs/promises");
  const decodePng = options.decodePng ?? decodePngWithSharp;
  let fetchedTiles = 0;
  const images = new Map<string, DemTileImage | null>();

  async function tileImage(
    name: string,
    zoom: number,
    tile: DemTile,
  ): Promise<DemTileImage | null> {
    const key = `${name}_${zoom}_${tile.x}_${tile.y}`;
    const cachedImage = images.get(key);
    if (cachedImage !== undefined) {
      return cachedImage;
    }
    await mkdir(options.cacheDirectory, { recursive: true });
    const path = `${options.cacheDirectory}/${key}.png`;
    let bytes = await readCachedTile(path, options.now());
    if (bytes === null) {
      const uri = `${DEM_TILE_ORIGIN}/${name}/${zoom}/${tile.x}/${tile.y}.png`;
      const response = await options.fetch(uri);
      if (!response.ok) {
        throw new Error(
          `標高タイルの取得に失敗しました: ${uri} (${response.status})`,
        );
      }
      bytes = Buffer.from(await response.arrayBuffer());
      await writeFile(path, bytes);
      fetchedTiles += 1;
    }
    const image = await decodePng(bytes);
    images.set(key, image);
    return image;
  }

  async function elevationFrom(
    name: string,
    zoom: number,
    point: LatLng,
  ): Promise<number | null> {
    const tile = demTileOf(point, zoom);
    const image = await tileImage(name, zoom, tile);
    if (image === null) {
      return null;
    }
    const pixel = demPixelOf(point, tile, zoom);
    const offset = (pixel.y * image.width + pixel.x) * image.channels;
    return decodeDemValue(
      image.data[offset],
      image.data[offset + 1],
      image.data[offset + 2],
    );
  }

  return {
    async elevationAt(point: LatLng): Promise<number | null> {
      const fiveMeter = await elevationFrom(
        FIVE_METER_TILE,
        FIVE_METER_ZOOM,
        point,
      );
      if (fiveMeter !== null) {
        return fiveMeter;
      }
      return elevationFrom(TEN_METER_TILE, TEN_METER_ZOOM, point);
    },
    get fetchedTiles(): number {
      return fetchedTiles;
    },
  };
}

export { DEM_CACHE_MAX_AGE_DAYS };
