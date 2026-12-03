import { NextRequest, NextResponse } from "next/server";

import { logger } from "../../../utils/logger";
import { getGeocodeSearcher } from "../../../lib/location/geocode-searcher";
import {
  getWalkAccessIndex,
  type WalkAccessStop,
} from "../../../lib/transit/stop-access";

interface GeocodeCandidateResponse {
  name: string;
  address: string;
  lat: number;
  lng: number;
  kind: string;
  /** 最寄り停留所までの徒歩距離（メートル）。測れないときは含めない。 */
  walkMeters?: number;
  /** 名前と街区がこの要素を一意に指すときだけ含める。 */
  osmElement?: { type: "node" | "way" | "relation"; id: number };
  wheelchair?: "yes" | "limited" | "no";
}

interface GeocodeSearchResponse {
  success: true;
  results: GeocodeCandidateResponse[];
}

interface GeocodeReverseResponse {
  success: true;
  location: {
    lat: number;
    lng: number;
    address: string;
    /** 最寄り停留所までの徒歩距離（メートル）。測れないときは含めない。 */
    walkMeters?: number;
  };
}

interface GeocodeErrorResponse {
  success: false;
  error: string;
}

/**
 * 徒歩距離を測る関数を返す。徒歩ネットワークか停留所を読めないときは
 * `null` を返し、呼び出し側は距離を付けずに地点検索を成功させる。近さを
 * 知らせられないことより、地点を選べないことの方が困る。
 */
async function createWalkMeasurer(): Promise<
  ((lat: number, lng: number) => number | undefined) | null
> {
  try {
    const { prisma } = await import("../../../lib/db/prisma");
    const rows = await prisma.stop.findMany({
      select: { id: true, lat: true, lon: true },
    });
    const stops: WalkAccessStop[] = rows.map((stop) => ({
      id: stop.id,
      lat: stop.lat,
      lon: stop.lon,
    }));
    const index = getWalkAccessIndex(stops);
    return (lat, lng) => {
      const access = index.measure(lat, lng);
      return access === null ? undefined : Math.round(access.meters);
    };
  } catch (error) {
    logger.error("徒歩距離を測れません:", error);
    return null;
  }
}

function errorResponse(error: string, status: number) {
  const body: GeocodeErrorResponse = { success: false, error };
  return NextResponse.json(body, { status });
}

function readCoordinate(value: string | null): number | null {
  if (value === null || value.trim().length === 0) {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    if (searchParams.has("address")) {
      return errorResponse(
        "address パラメーターは廃止しました。q か lat/lng を使ってください",
        400,
      );
    }

    const searcher = getGeocodeSearcher();
    if (searcher === null) {
      return errorResponse("地点索引を読み込めませんでした", 500);
    }

    const rawLat = searchParams.get("lat");
    const rawLng = searchParams.get("lng");
    if (rawLat !== null || rawLng !== null) {
      const lat = readCoordinate(rawLat);
      const lng = readCoordinate(rawLng);
      if (lat === null || lng === null) {
        return errorResponse("lat と lng には数値を指定してください", 400);
      }
      const address = searcher.reverse(lat, lng);
      if (address === null) {
        return errorResponse(
          "指定された座標の住所は見つかりませんでした",
          404,
        );
      }
      const measure = await createWalkMeasurer();
      const walkMeters = measure?.(lat, lng);
      const body: GeocodeReverseResponse = {
        success: true,
        location: {
          lat,
          lng,
          address,
          ...(walkMeters === undefined ? {} : { walkMeters }),
        },
      };
      return NextResponse.json(body);
    }

    const query = searchParams.get("q");
    if (query === null || query.trim().length === 0) {
      return errorResponse("q パラメーターが必要です", 400);
    }

    const results = searcher.search(query);
    if (results.length === 0) {
      const body: GeocodeSearchResponse = { success: true, results: [] };
      return NextResponse.json(body);
    }
    const measure = await createWalkMeasurer();
    const body: GeocodeSearchResponse = {
      success: true,
      results: results.map((candidate) => {
        const walkMeters = measure?.(candidate.lat, candidate.lng);
        return {
          name: candidate.name,
          address: candidate.address,
          lat: candidate.lat,
          lng: candidate.lng,
          kind: candidate.kind,
          ...(walkMeters === undefined ? {} : { walkMeters }),
          ...(candidate.osmElement === undefined
            ? {}
            : { osmElement: candidate.osmElement }),
          ...(candidate.wheelchair === undefined
            ? {}
            : { wheelchair: candidate.wheelchair }),
        };
      }),
    };
    return NextResponse.json(body);
  } catch (error) {
    logger.error("地点検索エラー:", error);
    return errorResponse("地点検索処理中にエラーが発生しました", 500);
  }
}
