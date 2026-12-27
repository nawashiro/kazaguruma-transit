import { appConfig } from "@/lib/config/app-config";
import { getGeocodeSearcher } from "@/lib/location/geocode-searcher";
import { createWalkMeasurer } from "@/lib/location/walk-measurer";
import { findFacilityByOsmElement } from "@/lib/location/facility-osm-lookup";
import { buildPlaceDetailUrl } from "../web-url";

export interface SearchPlacesArgs {
  q: string;
}

export interface PlaceCandidateOutput {
  name: string;
  address: string;
  lat: number;
  lng: number;
  kind: string;
  walkMeters?: number;
  osmElement?: { type: "node" | "way" | "relation"; id: number };
  wheelchair?: "yes" | "limited" | "no";
  url?: string;
}

export interface ReverseGeocodeArgs {
  lat: number;
  lng: number;
}

const GEOCODE_UNAVAILABLE_MESSAGE = "地点索引を読み込めませんでした。時間をおいてお試しください。";
const EMPTY_QUERY_MESSAGE = "検索語が空です。";
const INVALID_COORDINATES_MESSAGE = "座標が正しくありません。";
const ADDRESS_NOT_FOUND_MESSAGE = "指定された座標の住所は見つかりませんでした。";

function isCoordinateInRange(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export async function runSearchPlaces(
  args: SearchPlacesArgs,
): Promise<{ results: PlaceCandidateOutput[] }> {
  const query = args.q.trim();
  if (query.length === 0) {
    throw new Error(EMPTY_QUERY_MESSAGE);
  }
  const searcher = getGeocodeSearcher();
  if (searcher === null) {
    throw new Error(GEOCODE_UNAVAILABLE_MESSAGE);
  }
  const candidates = searcher.search(query);
  if (candidates.length === 0) {
    return { results: [] };
  }
  const measure = await createWalkMeasurer();
  return {
    results: candidates.map((candidate) => {
      const walkMeters = measure?.(candidate.lat, candidate.lng);
      const facility =
        candidate.osmElement === undefined
          ? null
          : findFacilityByOsmElement(candidate.osmElement);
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
        ...(facility === null
          ? {}
          : {
              url: buildPlaceDetailUrl(appConfig.appUrl, facility.id),
            }),
      };
    }),
  };
}

export async function runReverseGeocode(args: ReverseGeocodeArgs): Promise<{
  location: { lat: number; lng: number; address: string; walkMeters?: number };
}> {
  if (!isCoordinateInRange(args.lat, args.lng)) {
    throw new Error(INVALID_COORDINATES_MESSAGE);
  }
  const searcher = getGeocodeSearcher();
  if (searcher === null) {
    throw new Error(GEOCODE_UNAVAILABLE_MESSAGE);
  }
  const address = searcher.reverse(args.lat, args.lng);
  if (address === null) {
    throw new Error(ADDRESS_NOT_FOUND_MESSAGE);
  }
  const measure = await createWalkMeasurer();
  const walkMeters = measure?.(args.lat, args.lng);
  return {
    location: {
      lat: args.lat,
      lng: args.lng,
      address,
      ...(walkMeters === undefined ? {} : { walkMeters }),
    },
  };
}
