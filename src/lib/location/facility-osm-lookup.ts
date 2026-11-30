import "server-only";
import type { RouteDestinationFacility } from "@/types/route-facility";
import type { OsmElementRef } from "@/lib/location/wheelchair-status";
import {
  loadLocationPageData,
  type LocationWithArea,
} from "@/lib/location/location-page-data";
import { toRouteDestinationFacility } from "@/lib/location/destination-facility-resolver";

/**
 * OSM要素を指す施設データのレコードを、要素の完全一致だけで引く。
 * 名前や座標では寄せない。見つからなければ`null`。
 */
export function findFacilityByOsmElement(
  element: OsmElementRef,
): RouteDestinationFacility | null {
  const data = loadLocationPageData();
  if (data.status !== "success") {
    return null;
  }
  let found: LocationWithArea | undefined;
  for (const category of data.categories) {
    for (const location of category.locations) {
      if (
        location.osmElement.type === element.type &&
        location.osmElement.id === element.id
      ) {
        if (found !== undefined && found.id !== location.id) {
          return null;
        }
        found = location;
      }
    }
  }
  return found === undefined ? null : toRouteDestinationFacility(found);
}
