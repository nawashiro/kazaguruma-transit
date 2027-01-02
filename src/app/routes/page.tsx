import { headers } from "next/headers";
import { redirect } from "next/navigation";
import PageHeader from "@/components/layouts/PageHeader";
import RouteSearchResults from "@/components/features/RouteSearchResults";
import RouteSearchTracker from "@/components/features/RouteSearchTracker";
import { createNoIndexMetadata } from "@/lib/site/site-metadata";
import { searchRoutes } from "@/lib/transit/search-routes";
import { resolveRouteNearbyToilets } from "@/lib/location/nearby-toilets";

export const dynamic = "force-dynamic";

export const metadata = createNoIndexMetadata("経路検索結果 - 風ぐるま");

interface RoutesPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function RoutesPage({ searchParams }: RoutesPageProps) {
  const params = new URLSearchParams();
  for (const [name, values] of Object.entries(await searchParams)) {
    for (const value of Array.isArray(values) ? values : values === undefined ? [] : [values]) {
      params.append(name, value);
    }
  }
  const result = await searchRoutes(params, await headers());
  if (result.status === "limited") redirect("/rate-limit?source=routes");
  const destinationElement =
    result.status === "success"
      ? (result.facility?.osmElement ?? result.osmElement)
      : undefined;
  const nearbyToilets =
    result.status === "success" && result.routeInfo.type !== "none"
      ? await resolveRouteNearbyToilets(
          result.routeInfo,
          result.query.origin,
          result.query.destination,
          destinationElement === undefined
            ? {}
            : { placeElement: destinationElement },
        )
      : undefined;

  return (
    <div>
      <PageHeader
        title="経路検索結果"
        description="自動作成されたスケジュール"
        breadcrumbs={[
          { label: "トップ", href: "/" },
          { label: "経路検索結果" },
        ]}
      />
      {result.status === "success" && <RouteSearchTracker />}
      <RouteSearchResults result={result} nearbyToilets={nearbyToilets} />
    </div>
  );
}
