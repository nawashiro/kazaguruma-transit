import "server-only";
import type { Location } from "@/types/core";
import { getGeocodeSearcher } from "@/lib/location/geocode-searcher";
import {
  createRoutePlaceDisplay,
  type RoutePlaceDisplay,
  type RoutePlaceRole,
} from "./route-place-display";

/**
 * 地点行の表記を地点索引の逆引きだけで決める。索引を読めないときも
 * 失敗せず、座標の表記へ退避して経路本文の表示を止めない。
 */
export function resolveRoutePlace(
  role: RoutePlaceRole,
  point: Pick<Location, "lat" | "lng">,
  name?: string | null,
  nameFromLocationIndex = false,
): RoutePlaceDisplay {
  const address = getGeocodeSearcher()?.reverse(point.lat, point.lng) ?? null;
  return createRoutePlaceDisplay(role, point, address, name, nameFromLocationIndex);
}
