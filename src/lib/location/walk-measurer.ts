import { logger } from "@/utils/logger";
import { getWalkAccessIndex, type WalkAccessStop } from "@/lib/transit/stop-access";

/**
 * 徒歩距離を測る関数を返す。徒歩ネットワークか停留所を読めないときは
 * `null` を返し、呼び出し側は距離を付けずに地点検索を成功させる。近さを
 * 知らせられないことより、地点を選べないことの方が困る。
 */
export async function createWalkMeasurer(): Promise<
  ((lat: number, lng: number) => number | undefined) | null
> {
  try {
    const { prisma } = await import("@/lib/db/prisma");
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
