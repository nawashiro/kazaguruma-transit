import { appConfig } from "@/lib/config/app-config";
import {
  loadLocationPageData,
  type LocationCategoryWithArea,
} from "@/lib/location/location-page-data";
import { resolveLocationDetail } from "@/lib/location/location-detail-resolver";
import { loadLocationAccess } from "@/lib/location/location-access";
import {
  resolveNearbyToilets,
  type NearbyToilet,
} from "@/lib/location/nearby-toilets";
import { evaluateOpeningHours } from "@/lib/location/opening-hours";
import { getWheelchairStatus } from "@/lib/location/wheelchair-status";
import { resolveLocationImage } from "@/lib/location/location-image";
import { calculateDistance } from "@/lib/location/location-list-state";
import {
  buildPlaceCategoryUrl,
  buildPlaceDetailUrl,
} from "../web-url";

const LOCATION_DATA_UNAVAILABLE_MESSAGE =
  "場所データを読み込めませんでした。時間をおいてお試しください。";
const CATEGORY_NOT_FOUND_MESSAGE = "指定されたカテゴリが見つかりませんでした。";
const PLACE_NOT_FOUND_MESSAGE = "指定された場所が見つかりませんでした。";
const HOURS_NOTICE = "目安なので、正確な時間は施設に問い合わせてください。";

export interface PlaceCategoryOutput {
  categoryId: string;
  name: string;
  count: number;
  url: string;
}

export interface PlaceSummaryOutput {
  id: string;
  name: string;
  lat: number;
  lng: number;
  area: string;
  wheelchair: "yes" | "limited" | "no" | null;
  url: string;
  distanceKm?: number;
}

export interface ListPlacesArgs {
  categoryId: string;
  near?: { lat: number; lng: number };
}

export interface GetPlaceArgs {
  id: string;
}

function requireCategories(): LocationCategoryWithArea[] {
  const data = loadLocationPageData();
  if (data.status !== "success") {
    throw new Error(LOCATION_DATA_UNAVAILABLE_MESSAGE);
  }
  return data.categories;
}

export async function runListPlaceCategories(): Promise<{
  categories: PlaceCategoryOutput[];
}> {
  const categories = requireCategories();
  return {
    categories: categories.map((category) => ({
      categoryId: category.categoryId,
      name: category.category,
      count: category.locations.length,
      url: buildPlaceCategoryUrl(appConfig.appUrl, category.categoryId),
    })),
  };
}

export async function runListPlaces(args: ListPlacesArgs): Promise<{
  category: { categoryId: string; name: string };
  url: string;
  places: PlaceSummaryOutput[];
}> {
  const categories = requireCategories();
  const category = categories.find(
    (candidate) => candidate.categoryId === args.categoryId,
  );
  if (category === undefined) {
    throw new Error(CATEGORY_NOT_FOUND_MESSAGE);
  }

  const places: PlaceSummaryOutput[] = category.locations.map((location) => ({
    id: location.id,
    name: location.name,
    lat: location.lat,
    lng: location.lng,
    area: location.area,
    wheelchair: location.wheelchair ?? null,
    url: buildPlaceDetailUrl(appConfig.appUrl, location.id),
    ...(args.near === undefined
      ? {}
      : {
          distanceKm: calculateDistance(
            args.near.lat,
            args.near.lng,
            location.lat,
            location.lng,
          ),
        }),
  }));

  if (args.near !== undefined) {
    places.sort(
      (first, second) =>
        (first.distanceKm ?? Number.POSITIVE_INFINITY) -
        (second.distanceKm ?? Number.POSITIVE_INFINITY),
    );
  }

  return {
    category: { categoryId: category.categoryId, name: category.category },
    url: buildPlaceCategoryUrl(appConfig.appUrl, category.categoryId),
    places,
  };
}

export async function runGetPlace(args: GetPlaceArgs): Promise<{
  id: string;
  name: string;
  lat: number;
  lng: number;
  area: string;
  url: string;
  categories: Array<{ categoryId: string; name: string }>;
  wheelchair: {
    tag: "yes" | "limited" | "no" | null;
    state: string;
    description: string;
    referenceUrl: string;
  };
  openingHours?: {
    raw: string;
    state: "open" | "closed" | "all-day" | "unknown";
    notice: string;
    holidayWarning: boolean;
  };
  access?: {
    stop: { id: string; name: string; lat: number; lng: number };
    walkMeters: number;
    hasSteps: boolean;
    hasSteepSlope: boolean;
  };
  nearbyToilets: NearbyToilet[];
  relatedPages: Array<{ name: string; url: string }>;
  image?: {
    width: number;
    height: number;
    creator?: string;
    license: string;
    src: string;
    srcSet?: string;
  };
  phone?: { display: string; tel: string };
  websiteUri?: string;
  wikipediaUri?: string;
  osmElement: { type: "node" | "way" | "relation"; id: number };
  osmEditUrl: string;
}> {
  const categories = requireCategories();
  const data = loadLocationPageData();
  const resolved = resolveLocationDetail(args.id, data);
  if (resolved.status === "not-found" || resolved.status === "error") {
    throw new Error(PLACE_NOT_FOUND_MESSAGE);
  }
  if (resolved.status === "data-load-error") {
    throw new Error(LOCATION_DATA_UNAVAILABLE_MESSAGE);
  }
  const location = resolved.location;
  const wheelchairStatus = getWheelchairStatus(
    location.wheelchair ?? undefined,
    location.osmElement,
  );
  const [access, nearbyToilets] = await Promise.all([
    loadLocationAccess(location),
    resolveNearbyToilets({ lat: location.lat, lng: location.lng }),
  ]);
  const openingHours =
    typeof location.openingHours === "string" &&
    location.openingHours.trim().length > 0
      ? (() => {
          const evaluation = evaluateOpeningHours(location.openingHours, new Date());
          return {
            raw: evaluation.raw,
            state: evaluation.state,
            notice: HOURS_NOTICE,
            holidayWarning: evaluation.showHolidayWarning,
          };
        })()
      : undefined;
  const image = resolveLocationImage(location);
  const locationCategories = categories
    .filter((category) =>
      category.locations.some((candidate) => candidate.id === location.id),
    )
    .map((category) => ({ categoryId: category.categoryId, name: category.category }));

  return {
    id: location.id,
    name: location.name,
    lat: location.lat,
    lng: location.lng,
    area: location.area,
    url: buildPlaceDetailUrl(appConfig.appUrl, location.id),
    categories: locationCategories,
    wheelchair: {
      tag: location.wheelchair ?? null,
      state: wheelchairStatus.state,
      description: wheelchairStatus.description,
      referenceUrl: wheelchairStatus.referenceUrl,
    },
    ...(openingHours === undefined ? {} : { openingHours }),
    ...(access === null
      ? {}
      : {
          access: {
            stop: access.stop,
            walkMeters: access.walkMeters,
            hasSteps: access.hasSteps,
            hasSteepSlope: access.hasSteepSlope,
          },
        }),
    nearbyToilets,
    relatedPages: location.relatedPages ?? [],
    ...(image === null
      ? {}
      : {
          image: {
            width: image.width,
            height: image.height,
            ...(image.creator === undefined ? {} : { creator: image.creator }),
            license: image.license,
            src: image.variants[image.variants.length - 1].path,
            ...(image.variants.length > 1
              ? {
                  srcSet: image.variants
                    .map((variant) => `${variant.path} ${variant.width}w`)
                    .join(", "),
                }
              : {}),
          },
        }),
    ...(location.phone === undefined ? {} : { phone: location.phone }),
    ...(location.websiteUri === undefined
      ? {}
      : { websiteUri: location.websiteUri }),
    ...(location.wikipediaUri === undefined
      ? {}
      : { wikipediaUri: location.wikipediaUri }),
    osmElement: location.osmElement,
    osmEditUrl: location.osmEditUrl,
  };
}
