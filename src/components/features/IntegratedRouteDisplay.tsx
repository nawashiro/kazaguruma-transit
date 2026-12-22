import { Fragment } from "react";
import type { RouteDetailInfo, RouteDisplayStop } from "@/lib/transit/route-result-model";
import {
  ROUTE_PLACE_ROLE_LABEL,
  formatRoutePlaceCoordinates,
  type RoutePlaceDisplay,
} from "@/lib/transit/route-place-display";
import { hasWalkWarning } from "@/lib/transit/walk-access-level";
import {
  SlopeWarning,
  StepsWarning,
  WalkDistance,
  WalkWarning,
} from "./WalkDistance";
import { generateGoogleMapDirectionLink, generateGoogleMapPointLink } from "@/utils/maps";
import StopTimeDisplay from "./StopTimeDisplay";
import { calculateArrivalTime } from "@/lib/transit/route-display-model";
import RubyText from "@/lib/ruby/RubyText";
import type { RouteToiletDirectory } from "@/lib/location/route-toilet-groups";

interface IntegratedRouteDisplayProps {
  originStop: RouteDisplayStop;
  destinationStop: RouteDisplayStop;
  routes: RouteDetailInfo[];
  type: "direct" | "transfer" | "none";
  originLat?: number;
  originLng?: number;
  destLat?: number;
  destLng?: number;
  /** 出発地から乗車停留所までの徒歩距離（メートル）。 */
  originWalkMeters?: number;
  /** 降車停留所から目的地までの徒歩距離（メートル）。 */
  destinationWalkMeters?: number;
  /** 出発地から乗車停留所までの徒歩経路が階段を通るか。 */
  originWalkHasSteps?: boolean;
  /** 降車停留所から目的地までの徒歩経路が階段を通るか。 */
  destinationWalkHasSteps?: boolean;
  /** 出発地から乗車停留所までの徒歩経路が勾配8%超の坂を通るか。 */
  originWalkHasSteepSlope?: boolean;
  /** 降車停留所から目的地までの徒歩経路が勾配8%超の坂を通るか。 */
  destinationWalkHasSteepSlope?: boolean;
  /** 停留所まで遠すぎて経路を検索できなかった地点と、検索に使った上限。 */
  blockedBy?: {
    field: "origin" | "destination";
    meters: number;
    limitMeters: number;
  };
  /** 出発地の地点行の表記。 */
  originPlace?: RoutePlaceDisplay;
  /** 目的地の地点行の表記。 */
  destinationPlace?: RoutePlaceDisplay;
  toiletDirectory?: RouteToiletDirectory;
}

function toMinutes(time: string): number | undefined {
  const match = time.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match) return undefined;
  return Number(match[1]) * 60 + Number(match[2]);
}

function shiftTime(time: string, minutes: number): string {
  const base = toMinutes(time);
  if (base === undefined) return "時刻不明";
  const total = base + minutes;
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function formatTime(time: string): string {
  const base = toMinutes(time);
  if (base === undefined) return time;
  return `${Math.floor(base / 60)}時${base % 60}分`;
}

/**
 * 停留所までの徒歩時間。経路検索が徒歩ネットワークから求めた値を使う。
 * 値がないときは直線距離から概算しない。概算は実際の徒歩距離と食い違う。
 */
function walkMinutes(stop: RouteDisplayStop): number {
  return stop.walkingTimeMinutes ?? 0;
}

/**
 * 地点行の表記。地点表記を受け取れない呼び出しでは、座標を主表示にして
 * 「出発地」「目的地」の語を画面へ出さない。
 */
function placeOf(
  place: RoutePlaceDisplay | undefined,
  role: RoutePlaceDisplay["role"],
  lat: number | undefined,
  lng: number | undefined,
): RoutePlaceDisplay {
  if (place !== undefined) return place;
  return {
    role,
    label: formatRoutePlaceCoordinates(lat ?? 0, lng ?? 0),
  };
}

function AccentEdge() {
  return <hr className="bg-accent" />;
}

function SecondaryEdge() {
  return <hr className="bg-secondary-content dark:bg-secondary" />;
}

function BusNode() {
  return <div className="timeline-middle w-4">
    <span className="block size-4 rounded-full border-2 shadow-sm border-secondary-content bg-secondary"></span>
  </div>;
}

function WalkNode() {
  return <div className="timeline-middle w-4">
    <span className="block size-4 rounded-full border-2 shadow-sm border-accent-content bg-accent"></span>
  </div>;
}

function RouteName({ routeName }: { routeName: string }) {
  return <p className="py-1 font-bold text-secondary-content dark:text-secondary"><RubyText>{routeName}</RubyText></p>;
}

function TransferLabel() {
  return <p className="py-1"><RubyText>ここで乗り換え</RubyText></p>;
}

function ToiletIndexLink({
  href,
  placeName,
}: {
  href: string;
  placeName: string;
}) {
  return (
    <a href={`#${href}`} className="link block font-normal text-base">
      <span className="sr-only">{`${placeName}の`}</span>
      <RubyText>トイレ</RubyText>
    </a>
  );
}

function WalkLink({
  href,
  walkMeters,
  containsSteps,
  containsSteepSlope,
}: {
  href: string;
  walkMeters?: number;
  containsSteps?: boolean;
  containsSteepSlope?: boolean;
}) {
  if (walkMeters === undefined && !containsSteps && !containsSteepSlope) {
    return <a href={href} target="_blank" rel="noopener noreferrer" className="link"><RubyText>徒歩で移動(Googleマップ)</RubyText></a>;
  }
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex min-w-0 flex-col">
        <a href={href} target="_blank" rel="noopener noreferrer" className="link"><RubyText>徒歩で移動(Googleマップ)</RubyText></a>
        {walkMeters !== undefined && (
          <p className="flex flex-wrap items-center gap-2 text-base">
            {hasWalkWarning(walkMeters) && <WalkWarning walkMeters={walkMeters} />}
            <WalkDistance walkMeters={walkMeters} />
          </p>
        )}
      </div>
      {containsSteps && (
        <p className="flex items-center gap-2 text-base">
          <StepsWarning containsSteps={containsSteps} />
        </p>
      )}
      {containsSteepSlope && (
        <p className="flex items-center gap-2 text-base">
          <SlopeWarning containsSteepSlope={containsSteepSlope} />
        </p>
      )}
    </div>
  );
}

export default function IntegratedRouteDisplay({
  originStop, destinationStop, routes, type, originLat, originLng, destLat, destLng,
  originWalkMeters, destinationWalkMeters,
  originWalkHasSteps, destinationWalkHasSteps,
  originWalkHasSteepSlope, destinationWalkHasSteepSlope, blockedBy,
  originPlace, destinationPlace, toiletDirectory,
}: IntegratedRouteDisplayProps) {
  if (type === "none" && blockedBy !== undefined) {
    const place = ROUTE_PLACE_ROLE_LABEL[blockedBy.field];
    const distance = `${Math.round(blockedBy.meters)}m`;
    return <section className="text-base">
      <h2 className="mb-2 text-xl font-bold"><RubyText>バス停が遠すぎます</RubyText></h2>
      <p><RubyText>{`${place}は最寄りのバス停から徒歩${distance}離れています。`}</RubyText></p>
      <p className="mt-2">
        <RubyText>{`バス停から${blockedBy.limitMeters}m以内の地点を選んでください。`}
      </RubyText></p>
    </section>;
  }

  if (type === "none") return <section className="text-base">
    <h2 className="mb-2 text-xl font-bold"><RubyText>ルートが見つかりません</RubyText></h2>
    <p><RubyText>この2つの地点を結ぶルートが見つかりませんでした</RubyText></p>
    <p className="mt-2"><RubyText>別の交通手段をご検討ください</RubyText></p>
  </section>;

  const originStopLat = originStop.stop_lat || originStop.lat || 0;
  const originStopLng = originStop.stop_lon || originStop.lng || 0;
  const destinationStopLat = destinationStop.stop_lat || destinationStop.lat || 0;
  const destinationStopLng = destinationStop.stop_lon || destinationStop.lng || 0;
  const originMap = originLat && originLng && originStopLat && originStopLng
    ? generateGoogleMapDirectionLink(originLat, originLng, originStopLat, originStopLng) : undefined;
  const destinationMap = destLat && destLng && destinationStopLat && destinationStopLng
    ? generateGoogleMapDirectionLink(destinationStopLat, destinationStopLng, destLat, destLng) : undefined;
  const originPoint = originLat && originLng ? generateGoogleMapPointLink(originLat, originLng) : undefined;
  const destinationPoint = destLat && destLng ? generateGoogleMapPointLink(destLat, destLng) : undefined;

  const firstRoute = routes[0];
  const lastArrivalTime = firstRoute?.transfers?.length
    ? firstRoute.transfers[firstRoute.transfers.length - 1].nextRoute.arrivalTime
    : firstRoute?.arrivalTime;
  const originDeparture = firstRoute?.departureTime && originMap
    ? shiftTime(firstRoute.departureTime, -walkMinutes(originStop)) : undefined;
  const destinationArrival = lastArrivalTime && destinationMap
    ? shiftTime(lastArrivalTime, walkMinutes(destinationStop)) : undefined;
  const originPlaceRow = placeOf(originPlace, "origin", originLat, originLng);
  const destinationPlaceRow = placeOf(destinationPlace, "destination", destLat, destLng);
  const shownStopIds = new Set<string>();
  const toiletLinkForStop = (stopId: string, placeName: string) => {
    if (
      toiletDirectory === undefined ||
      stopId.length === 0 ||
      stopId === "unknown" ||
      shownStopIds.has(stopId)
    ) {
      return null;
    }
    shownStopIds.add(stopId);
    const href = toiletDirectory.stopLinks[stopId];
    return href === undefined ? null : <ToiletIndexLink href={href} placeName={placeName} />;
  };

  return <section className="min-w-0 space-y-4 break-words text-base">
    <ol className="timeline timeline-vertical timeline-compact">
      {originPoint && originDeparture && <li>
        <WalkNode />
        <div className="timeline-end min-w-0 w-full">
          <StopTimeDisplay
            stopName={originPlaceRow.label}
            address={originPlaceRow.address}
            roleLabel={ROUTE_PLACE_ROLE_LABEL[originPlaceRow.role]}
            href={originPoint}
            time={formatTime(originDeparture)}
            dateTime={originDeparture}
            rubyStopName={!originPlaceRow.labelFromLocationIndex}
            trailing={
              toiletDirectory?.originLink !== undefined ? (
                <ToiletIndexLink
                  href={toiletDirectory.originLink}
                  placeName={originPlaceRow.label}
                />
              ) : undefined
            }
          />
        </div>
        <AccentEdge />
      </li>}
      {originMap && <li>
        <AccentEdge />
        <div className="timeline-middle w-4"></div>
        <div className="timeline-end min-w-0 w-full">
          <WalkLink
            href={originMap}
            walkMeters={originWalkMeters}
            containsSteps={originWalkHasSteps}
            containsSteepSlope={originWalkHasSteepSlope}
          />
        </div>
        <AccentEdge />
      </li>}
      {routes.map((route) => {
        const departure = route.departureTime || "時刻不明";
        const arrival = route.arrivalTime || calculateArrivalTime(departure, type === "direct" ? 45 : 30);
        const transfer = route.transfers?.[0];
        const afterRideStop = transfer?.transferStop ?? destinationStop;
        const transferDeparture = transfer?.nextRoute.departureTime || calculateArrivalTime(arrival, 15);
        const transferArrival = transfer?.nextRoute.arrivalTime || calculateArrivalTime(calculateArrivalTime(arrival, 15), 30);
        const afterRideEdge = (transfer || destinationMap) ? <AccentEdge /> : null;
        return <Fragment key={route.routeId}>
          <li>
            {originMap ? <AccentEdge /> : null}
            <BusNode />
            <div className="timeline-end min-w-0 w-full">
              <StopTimeDisplay
                stopName={originStop.stopName}
                time={formatTime(departure)}
                dateTime={departure}
                trailing={toiletLinkForStop(originStop.stopId, originStop.stopName)}
              />
            </div>
            <SecondaryEdge />
          </li>
          <li>
            <SecondaryEdge />
            <div className="timeline-middle w-4"></div>
            <div className="timeline-end min-w-0 w-full">
              <RouteName routeName={route.routeName} />
            </div>
            <SecondaryEdge />
          </li>
          <li>
            <SecondaryEdge />
            <BusNode />
            <div className="timeline-end min-w-0 w-full">
              <StopTimeDisplay
                stopName={afterRideStop.stopName}
                time={formatTime(arrival)}
                dateTime={arrival}
                trailing={toiletLinkForStop(afterRideStop.stopId, afterRideStop.stopName)}
              />
            </div>
            {afterRideEdge}
          </li>
          {transfer && <Fragment key={transfer.transferStop.stopId}>
            <li>
              <AccentEdge />
              <div className="timeline-middle w-4"></div>
              <div className="timeline-end min-w-0 w-full">
                <TransferLabel />
              </div>
              <AccentEdge />
            </li>
            <li>
              <AccentEdge />
              <BusNode />
              <div className="timeline-end min-w-0 w-full">
                <StopTimeDisplay stopName={transfer.transferStop.stopName} time={formatTime(transferDeparture)} dateTime={transferDeparture} />
              </div>
              <SecondaryEdge />
            </li>
            <li>
              <SecondaryEdge />
              <div className="timeline-middle w-4"></div>
              <div className="timeline-end min-w-0 w-full">
                <RouteName routeName={transfer.nextRoute.routeName} />
              </div>
              <SecondaryEdge />
            </li>
            <li>
              <SecondaryEdge />
              <BusNode />
              <div className="timeline-end min-w-0 w-full">
                <StopTimeDisplay
                  stopName={destinationStop.stopName}
                  time={formatTime(transferArrival)}
                  dateTime={transferArrival}
                  trailing={toiletLinkForStop(destinationStop.stopId, destinationStop.stopName)}
                />
              </div>
              {destinationMap ? <AccentEdge /> : null}
            </li>
          </Fragment>}
        </Fragment>;
      })}
      {destinationMap && <li>
        <AccentEdge />
        <div className="timeline-middle w-4"></div>
        <div className="timeline-end min-w-0 w-full">
          <WalkLink
              href={destinationMap}
              walkMeters={destinationWalkMeters}
              containsSteps={destinationWalkHasSteps}
              containsSteepSlope={destinationWalkHasSteepSlope}
            />
        </div>
        <AccentEdge />
      </li>}
      {destinationPoint && destinationArrival && <li>
        <AccentEdge />
        <WalkNode />
        <div className="timeline-end min-w-0 w-full">
          <StopTimeDisplay
            stopName={destinationPlaceRow.label}
            address={destinationPlaceRow.address}
            roleLabel={ROUTE_PLACE_ROLE_LABEL[destinationPlaceRow.role]}
            href={destinationPoint}
            time={formatTime(destinationArrival)}
            dateTime={destinationArrival}
            rubyStopName={!destinationPlaceRow.labelFromLocationIndex}
            trailing={
              toiletDirectory?.destinationLink !== undefined ? (
                <ToiletIndexLink
                  href={toiletDirectory.destinationLink}
                  placeName={destinationPlaceRow.label}
                />
              ) : undefined
            }
          />
        </div>
      </li>}
    </ol>
  </section>;
}
