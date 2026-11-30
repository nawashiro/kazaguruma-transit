import "server-only";
import type { OsmElementRef } from "@/lib/location/wheelchair-status";
import { getGeocodeSearcher } from "@/lib/location/geocode-searcher";

export type OsmDestinationResult =
  | {
      status: "success";
      name: string;
      lat: number;
      lng: number;
      wheelchair?: "yes" | "limited" | "no";
    }
  | { status: "not-found" }
  | { status: "data-load-error" };

/** OSM要素を名前索引から解決する。座標への切り替えはしない。 */
export function resolveOsmDestination(
  element: OsmElementRef,
): OsmDestinationResult {
  const searcher = getGeocodeSearcher();
  if (searcher === null) {
    return { status: "data-load-error" };
  }
  const candidate = searcher.findByElement(element);
  if (candidate === null) {
    return { status: "not-found" };
  }
  return {
    status: "success",
    name: candidate.name,
    lat: candidate.lat,
    lng: candidate.lng,
    ...(candidate.wheelchair === undefined
      ? {}
      : { wheelchair: candidate.wheelchair }),
  };
}
