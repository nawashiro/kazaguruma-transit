import PageHeader from "@/components/layouts/PageHeader";
import SiteSymbol from "@/components/layouts/SiteSymbol";
import HomeRouteForm from "@/components/features/HomeRouteForm";
import {
  readLocationArtifact,
  type LocationArtifact,
  type LocationArtifactReadResult,
} from "@/lib/location/location-artifact";
import { resolveFacilityDestination } from "@/lib/location/destination-facility-resolver";
import { DESTINATION_FACILITY_ID_PARAM } from "@/lib/location/facility-id";
import { SITE_DESCRIPTION } from "@/lib/site/site-description";
import { createHomeMetadata } from "@/lib/site/site-metadata";
import type { RouteDestinationCategory } from "@/types/route-destinations";
import RubyText from "@/lib/ruby/RubyText";

export const metadata = createHomeMetadata();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isSerializableValue(
  value: unknown,
  ancestors: Set<object> = new Set(),
): boolean {
  if (value === null) {
    return true;
  }

  if (typeof value === "string" || typeof value === "boolean") {
    return true;
  }

  if (typeof value === "number") {
    return Number.isFinite(value);
  }

  if (typeof value !== "object" || ancestors.has(value)) {
    return false;
  }

  const nextAncestors = new Set(ancestors);
  nextAncestors.add(value);

  if (Array.isArray(value)) {
    return value.every((item) => isSerializableValue(item, nextAncestors));
  }

  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    return false;
  }

  return Object.values(value).every((item) =>
    isSerializableValue(item, nextAncestors),
  );
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isRouteDestinations(
  value: unknown,
): value is RouteDestinationCategory[] {
  if (
    !isSerializableValue(value) ||
    !Array.isArray(value) ||
    value.length === 0
  ) {
    return false;
  }

  return value.every((category) => {
    if (
      !isRecord(category) ||
      !isNonEmptyString(category.category) ||
      !isNonEmptyString(category.categoryId) ||
      !Array.isArray(category.locations) ||
      category.locations.length === 0
    ) {
      return false;
    }

    return category.locations.every(
      (location) =>
        isRecord(location) &&
        isNonEmptyString(location.id) &&
        isNonEmptyString(location.name) &&
        typeof location.lat === "number" &&
        Number.isFinite(location.lat) &&
        typeof location.lng === "number" &&
        Number.isFinite(location.lng) &&
        (location.walkMeters === undefined ||
          (typeof location.walkMeters === "number" &&
            Number.isInteger(location.walkMeters) &&
            location.walkMeters >= 0)),
    );
  });
}

interface HomeData {
  routeDestinations: RouteDestinationCategory[];
  artifact: LocationArtifact;
}

interface HomePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function getHomeData(result: LocationArtifactReadResult): HomeData | null {
  if (result.status !== "success") {
    return null;
  }

  const artifact: unknown = result.artifact;
  if (!isRecord(artifact) || !isRecord(artifact.sources)) {
    return null;
  }

  const routeDestinations: unknown = artifact.sources.routeDestinations;
  return isRouteDestinations(routeDestinations)
    ? { routeDestinations, artifact: result.artifact }
    : null;
}

function readFacilityId(
  facilityIds: string | string[] | undefined,
): string | null {
  return typeof facilityIds === "string" ? facilityIds : null;
}

function HomeDataError() {
  return (
    <div>
      <PageHeader
        title="風ぐるま乗換案内"
        description={SITE_DESCRIPTION}
        symbol={<SiteSymbol />}
      />
      <div
        className="alert alert-error alert-soft text-base-content!"
        role="alert"
      >
        <p><RubyText>施設データの読み込みに失敗しました。時間をおいて再試行してください。</RubyText></p>
      </div>
    </div>
  );
}

export default async function Home({ searchParams }: HomePageProps) {
  let result: LocationArtifactReadResult;

  try {
    result = readLocationArtifact();
  } catch {
    return <HomeDataError />;
  }

  const data = getHomeData(result);
  if (data === null) {
    return <HomeDataError />;
  }

  const params = await searchParams;
  const facilityId = readFacilityId(params[DESTINATION_FACILITY_ID_PARAM]);
  const destination =
    facilityId === null
      ? null
      : resolveFacilityDestination(data.artifact, facilityId);

  return (
    <HomeRouteForm
      routeDestinations={data.routeDestinations}
      initialDestination={destination}
    />
  );
}
