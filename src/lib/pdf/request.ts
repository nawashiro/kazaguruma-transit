/**
 * PDF生成の要求。`/api/pdf/generate`が受け取る形で、経路検索の結果から
 * 組み立てる。紙面に出す情報はここで足りる範囲に限る。
 */

export interface PdfStopInfo {
  stopId: string;
  stopName: string;
  distance: number;
  stop_lat?: number;
  stop_lon?: number;
  lat?: number;
  lng?: number;
  /** 徒歩ネットワークから求めた徒歩時間（分）。地点行の時刻に加減する。 */
  walkingTimeMinutes?: number;
}

export interface PdfRouteInfo {
  routeId: string;
  routeName: string;
  routeShortName: string;
  routeLongName: string;
  routeColor: string;
  routeTextColor: string;
  departureTime?: string;
  arrivalTime?: string;
  stopCount?: number;
  transfers?: Array<{
    transferStop: {
      stopId: string;
      stopName: string;
      stopLat: number;
      stopLon: number;
    };
    nextRoute: PdfRouteInfo;
  }>;
}

/** 地点行の表記。地点索引を読めないときは持たない。 */
export interface PdfPlaceDisplay {
  /** 主表示。名前、住所、座標の順に採る。 */
  label: string;
  /** 主表示と別に示す住所。 */
  address?: string;
  /** 主表示が地点索引（OSM）から得た名前か。読みを保証できないため、ルビを振らない。 */
  labelFromLocationIndex?: boolean;
}

export interface GeneratePdfRequest {
  originStop: PdfStopInfo;
  destinationStop: PdfStopInfo;
  routes: PdfRouteInfo[];
  type: "direct" | "transfer" | "none";
  transfers: number;
  departures?: Array<{
    route_id: string;
    trip_id: string;
    departure_time: string;
    stop_id: string;
    stop_name: string;
    sequence: number;
  }>;
  message?: string;
  originLat?: number;
  originLng?: number;
  destLat?: number;
  destLng?: number;
  selectedDateTime?: string;
  /** 徒歩区間の折れ線。道の上の座標だけを渡し、2点に満たないときは線を描かない。 */
  walkPaths?: {
    originToStop?: Array<[number, number]>;
    stopToDestination?: Array<[number, number]>;
  };
  memoData?: Record<
    string,
    {
      id: string;
      content: string;
      busStopTag: string;
      evaluationStats: {
        positiveCount: number;
        negativeCount: number;
        score: number;
      };
    }
  >;
  /** 出発地の地点行の表記。 */
  originPlace?: PdfPlaceDisplay;
  /** 目的地の地点行の表記。 */
  destinationPlace?: PdfPlaceDisplay;
  /** 出発地から乗車停留所までの徒歩距離（メートル）。 */
  originWalkMeters?: number;
  /** 降車停留所から目的地までの徒歩距離（メートル）。 */
  destinationWalkMeters?: number;
  originWalkHasSteps?: boolean;
  destinationWalkHasSteps?: boolean;
  originWalkHasSteepSlope?: boolean;
  destinationWalkHasSteepSlope?: boolean;
}

/**
 * 紙面の日付表記。検索日時は`2026-12-01T08:00`の形で渡る。文字列の先頭から
 * 日付を読むのは、サーバーのタイムゾーンで日付がずれないようにするため。
 * 読めないときは端末の現在時刻を使う。
 */
export function formatSheetDate(selectedDateTime?: string): string {
  const weekdays = ["日", "月", "火", "水", "木", "金", "土"];
  const match =
    selectedDateTime === undefined
      ? null
      : /^(\d{4})-(\d{2})-(\d{2})/.exec(selectedDateTime);
  if (match !== null) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const weekday = weekdays[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
    return `${year}年${month}月${day}日（${weekday}）`;
  }
  const now = new Date();
  return `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日（${
    weekdays[now.getDay()]
  }）`;
}

/** `08:45:00`を8時45分にする。時刻へ分を加減するために分へ直す。 */
export function timeToMinutes(time: string | undefined): number | undefined {
  if (time === undefined) {
    return undefined;
  }
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(time);
  return match === null ? undefined : Number(match[1]) * 60 + Number(match[2]);
}

/**
 * 乗降の時刻から徒歩の分だけずらした時刻を返す。徒歩時間が分からないときは
 * 何も返さない。ウェブの結果ページと同じ規則で、固定の余裕は足さない。
 */
export function shiftSheetTime(
  time: string | undefined,
  minutes: number | undefined,
): string | undefined {
  const base = timeToMinutes(time);
  if (base === undefined || minutes === undefined) {
    return undefined;
  }
  const total = ((base + minutes) % 1440 + 1440) % 1440;
  return `${Math.floor(total / 60)}時${total % 60}分`;
}

/**
 * `08:45:00`を`8時45分`にする。ウェブの結果ページと同じ表記へ揃えるため、
 * 時と分を漢字で結び、分が0でも時だけに略さない。読めない表記はそのまま返す。
 */
export function formatSheetTime(time: string | undefined): string | undefined {
  if (time === undefined) {
    return undefined;
  }
  const minutes = timeToMinutes(time);
  return minutes === undefined ? "時刻不明" : `${Math.floor(minutes / 60)}時${minutes % 60}分`;
}
