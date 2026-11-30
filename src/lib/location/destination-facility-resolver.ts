import type { Location } from "@/types/core";
import type { LocationArtifact } from "@/lib/location/location-artifact";
import { resolveLocationDetail } from "@/lib/location/location-detail-resolver";
import {
  loadLocationPageData,
  projectLocationPageData,
  type LocationWithArea,
} from "@/lib/location/location-page-data";
import type { RouteDestinationFacility } from "@/types/route-facility";

export type DestinationFacilityResult =
  | { status: "success"; facility: RouteDestinationFacility }
  | { status: "not-found" }
  | { status: "data-load-error" }
  | { status: "invalid-data" };

export type DestinationLocationResult =
  | { status: "success"; location: LocationWithArea }
  | { status: "not-found" }
  | { status: "data-load-error" }
  | { status: "invalid-data" };

/** 施設IDを、場所詳細と同じ生成物から解決する。座標への切り替えはしない。 */
export function resolveDestinationLocation(
  facilityId: string,
): DestinationLocationResult {
  const result = resolveLocationDetail(facilityId, loadLocationPageData());
  switch (result.status) {
    case "success":
      return { status: "success", location: result.location };
    case "not-found":
      return { status: "not-found" };
    case "data-load-error":
      return { status: "data-load-error" };
    case "error":
      return { status: "invalid-data" };
  }
}

export function toRouteDestinationFacility(
  location: LocationWithArea,
): RouteDestinationFacility {
  const facility: RouteDestinationFacility = {
    id: location.id,
    name: location.name,
    lat: location.lat,
    lng: location.lng,
    relatedPages: location.relatedPages ?? [],
    osmElement: location.osmElement,
    wheelchair: location.wheelchair,
  };
  if (location.imageUri !== undefined) facility.imageUri = location.imageUri;
  if (location.imageCreator !== undefined) {
    facility.imageCreator = location.imageCreator;
  }
  if (location.imageLicense !== undefined) {
    facility.imageLicense = location.imageLicense;
  }
  if (location.image !== undefined) facility.image = location.image;
  return facility;
}

/** 結果ページで表示する目的地の施設情報。 */
export function resolveDestinationFacility(
  facilityId: string,
): DestinationFacilityResult {
  const result = resolveDestinationLocation(facilityId);
  return result.status === "success"
    ? { status: "success", facility: toRouteDestinationFacility(result.location) }
    : result;
}

/**
 * 入力画面へ渡す、施設IDから解決した目的地。徒歩距離があれば警告に使えるよう
 * 併せて返し、解決できないIDは確定しない。
 */
export function resolveFacilityDestination(
  artifact: LocationArtifact,
  facilityId: string,
): Location | null {
  const result = resolveLocationDetail(
    facilityId,
    projectLocationPageData(artifact),
  );
  if (result.status !== "success") {
    return null;
  }

  const location = result.location;
  const destination: Location = {
    lat: location.lat,
    lng: location.lng,
    address: location.name,
    facilityId: location.id,
  };
  if (location.walkMeters !== undefined) {
    destination.walkMeters = location.walkMeters;
  }
  return destination;
}
