import IntegratedRouteDisplay from "./IntegratedRouteDisplay";
import DirectWalkNotice from "./DirectWalkNotice";
import RouteResultCommunity from "./RouteResultCommunity";
import DestinationFacilitySection from "./DestinationFacilitySection";
import OsmDestinationSection from "./OsmDestinationSection";
import { RouteNearbyToiletSection } from "./RouteNearbyToiletSection";
import { generateGoogleMapDirectionLink } from "@/utils/maps";
import type { RouteSearchResult } from "@/lib/transit/search-routes";
import RubyText from "@/lib/ruby/RubyText";
import type { RouteNearbyToilets } from "@/lib/location/nearby-toilets";
import { buildRouteToiletDirectory } from "@/lib/location/route-toilet-groups";

interface RouteSearchResultsProps {
  result: Exclude<RouteSearchResult, { status: "limited" }>;
  nearbyToilets?: RouteNearbyToilets;
}

export default function RouteSearchResults({ result, nearbyToilets }: RouteSearchResultsProps) {
  const toiletDirectory =
    result.status === "success"
      ? buildRouteToiletDirectory(
          result.routeInfo,
          result.query.origin,
          result.query.destination,
          nearbyToilets,
        )
      : undefined;

  return (
    <div className="flex min-w-0 flex-col gap-4 text-base break-words">
      {result.status === "error" ? (
        <div role="alert" className="alert alert-error alert-soft text-base-content!">
          <p><RubyText>{result.message}</RubyText></p>
        </div>
      ) : <>
        {result.routeInfo.directWalkSuggestion !== undefined && (
          <DirectWalkNotice
            walkMinutes={result.routeInfo.directWalkSuggestion.walkMinutes}
            walkMeters={result.routeInfo.directWalkSuggestion.walkMeters}
            href={generateGoogleMapDirectionLink(
              result.query.origin.lat,
              result.query.origin.lng,
              result.query.destination.lat,
              result.query.destination.lng,
            )}
            hasSteps={result.routeInfo.directWalkHasSteps}
            hasSteepSlope={result.routeInfo.directWalkHasSteepSlope}
          />
        )}
        <IntegratedRouteDisplay
          originStop={result.routeInfo.originStop}
          destinationStop={result.routeInfo.destinationStop}
          routes={result.routeInfo.routes}
          type={result.routeInfo.type}
          originLat={result.query.origin.lat}
          originLng={result.query.origin.lng}
          destLat={result.query.destination.lat}
          destLng={result.query.destination.lng}
          originWalkMeters={result.routeInfo.originWalkMeters}
          destinationWalkMeters={result.routeInfo.destinationWalkMeters}
          originWalkHasSteps={result.routeInfo.originWalkHasSteps}
          destinationWalkHasSteps={result.routeInfo.destinationWalkHasSteps}
          originWalkHasSteepSlope={result.routeInfo.originWalkHasSteepSlope}
          destinationWalkHasSteepSlope={
            result.routeInfo.destinationWalkHasSteepSlope
          }
          blockedBy={result.routeInfo.blockedBy}
          originPlace={result.routeInfo.originPlace}
          destinationPlace={result.routeInfo.destinationPlace}
          toiletDirectory={toiletDirectory}
        />
        <RouteResultCommunity routeInfo={result.routeInfo} query={result.query}>
          {result.facility !== undefined && (
            <DestinationFacilitySection facility={result.facility} />
          )}
          {result.osmDestination !== undefined &&
            result.osmElement !== undefined && (
              <OsmDestinationSection
                name={result.osmDestination.name}
                wheelchair={result.osmDestination.wheelchair}
                osmElement={result.osmElement}
              />
            )}
          <RouteNearbyToiletSection groups={toiletDirectory?.groups ?? []} />
        </RouteResultCommunity>
      </>}
    </div>
  );
}
