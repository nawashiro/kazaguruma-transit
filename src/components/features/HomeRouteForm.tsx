"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import DateTimeSelector from "@/components/features/DateTimeSelector";
import OriginSelector from "@/components/features/OriginSelector";
import DestinationSelector from "@/components/features/DestinationSelector";
import Button from "@/components/ui/Button";
import PageHeader from "@/components/layouts/PageHeader";
import SiteSymbol from "@/components/layouts/SiteSymbol";
import Announcement from "@/components/features/Announcement";
import SiteNotice from "@/components/features/SiteNotice";
import StepLegend from "@/components/features/StepLegend";
import { DESTINATION_FACILITY_ID_PARAM } from "@/lib/location/facility-id";
import {
  DESTINATION_OSM_ID_PARAM,
  DESTINATION_OSM_TYPE_PARAM,
  ORIGIN_OSM_ID_PARAM,
  ORIGIN_OSM_TYPE_PARAM,
} from "@/lib/transit/route-place-request";
import type { Location } from "@/types/core";
import { SITE_DESCRIPTION } from "@/lib/site/site-description";
import type { RouteDestinationCategory } from "@/types/route-destinations";
import { logger } from "@/utils/logger";
import { markSearchStart, track } from "@/lib/analytics/tracking";
import { isUnsearchablePlace } from "@/lib/transit/walk-access-level";
import RubyText from "@/lib/ruby/RubyText";

const UNSEARCHABLE_MESSAGE =
  "経路を検索できない地点があります。地点を選び直してください。";
const FARE_GUIDE_URL =
  "https://www.city.chiyoda.lg.jp/koho/kenko/koresha/gaishutsu/shin-kazaguruma/ryokin.html";

/**
 * 施設詳細は徒歩距離を目的地のJSONへ載せて渡す。載っていないときは距離を
 * 示さず、地点そのものを確定済みとして扱う。
 */
function readWalkMeters(candidate: Location): number | undefined {
  const walkMeters = (candidate as { walkMeters?: unknown }).walkMeters;
  return typeof walkMeters === "number" &&
    Number.isInteger(walkMeters) &&
    walkMeters >= 0
    ? walkMeters
    : undefined;
}

function withWalkMeters(candidate: Location): Location {
  const walkMeters = readWalkMeters(candidate);
  return walkMeters === undefined ? candidate : { ...candidate, walkMeters };
}

/** 座標付きリンクで渡された目的地を読む。 */
function readLinkedDestination(value: string): Location | null {
  try {
    const destination = JSON.parse(decodeURIComponent(value)) as Location;
    return Number.isFinite(destination.lat) &&
      Number.isFinite(destination.lng) &&
      typeof destination.address === "string"
      ? destination
      : null;
  } catch (error) {
    logger.error("目的地情報の解析に失敗しました:", error);
    return null;
  }
}

interface HomeRouteFormProps {
  routeDestinations: RouteDestinationCategory[];
  /** 施設IDから解決済みの目的地。 */
  initialDestination?: Location | null;
}

export default function HomeRouteForm({
  routeDestinations,
  initialDestination = null,
}: HomeRouteFormProps) {
  const [selectedOrigin, setSelectedOrigin] = useState<Location | null>(null);
  const [selectedDestination, setSelectedDestination] = useState<Location | null>(
    initialDestination === null ? null : withWalkMeters(initialDestination),
  );
  const [prioritizeSpeed, setPrioritizeSpeed] = useState(false);
  const [validateLocations, setValidateLocations] = useState(false);
  const locationInputs = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setPrioritizeSpeed(localStorage.getItem("prioritizeSpeed") === "true");
    } catch {
      // ブラウザが保存領域を拒否しても、画面内の選択は利用できる。
    }
    const params = new URLSearchParams(window.location.search);
    const destinationParam = params.get("destination");
    if (!destinationParam) return;
    const destination = readLinkedDestination(destinationParam);
    if (destination !== null) {
      setSelectedDestination(withWalkMeters(destination));
      track("place_select", { field: "destination", source: "detail" });
    }
    window.history.replaceState({}, document.title, window.location.pathname);
  }, []);

  const selectPriority = (value: boolean) => {
    setPrioritizeSpeed(value);
    try {
      localStorage.setItem("prioritizeSpeed", String(value));
    } catch {
      // 保存できない端末でも、GET送信は選択値を使う。
    }
  };

  const unsearchable =
    (selectedOrigin !== null && isUnsearchablePlace(selectedOrigin)) ||
    (selectedDestination !== null && isUnsearchablePlace(selectedDestination));

  const validateSearch = (event: FormEvent<HTMLFormElement>) => {
    if (unsearchable) {
      event.preventDefault();
      return;
    }
    if (!selectedOrigin || !selectedDestination) {
      event.preventDefault();
      track("validation_failed", {
        missing: !selectedOrigin && !selectedDestination
          ? "both"
          : !selectedOrigin ? "origin" : "destination",
      });
      flushSync(() => setValidateLocations(true));
      locationInputs.current?.querySelector<HTMLInputElement>('input[aria-invalid="true"]')?.focus();
      return;
    }
    markSearchStart();
  };

  return (
    <div className="min-w-0">
      <PageHeader
        title="風ぐるま乗換案内"
        description={SITE_DESCRIPTION}
        symbol={<SiteSymbol />}
      />
      <section
        data-testid="fare-summary"
        aria-label="運賃"
        className="card card-border mb-6 bg-base-100"
      >
        <div className="card-body flex-row flex-wrap items-center gap-3 p-4">
          <p className="grow-0 text-base font-bold">
            <RubyText>ひと乗り100円</RubyText>
          </p>
          <a
            href={FARE_GUIDE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="link inline-flex min-h-[44px] items-center text-base"
          >
            <RubyText>公式案内</RubyText>
          </a>
        </div>
      </section>
      <div className="mb-6"><Announcement /></div>
      <div ref={locationInputs} className="space-y-4 min-w-0">
        <DestinationSelector categories={routeDestinations} stepNumber={1} selectedLocation={selectedDestination}
          onDestinationSelected={setSelectedDestination} onEdit={() => setSelectedDestination(null)}
          validationError={validateLocations && !selectedDestination ? "目的地を確定してください" : undefined} />
        <OriginSelector stepNumber={2} selectedLocation={selectedOrigin} onOriginSelected={setSelectedOrigin} onEdit={() => setSelectedOrigin(null)}
          validationError={validateLocations && !selectedOrigin ? "出発地を確定してください" : undefined} />
        <form action="/routes" method="get" onSubmit={validateSearch} className="space-y-4 min-w-0">
          {selectedOrigin?.osmElement !== undefined
            ? <>
                <input type="hidden" name={ORIGIN_OSM_TYPE_PARAM} value={selectedOrigin.osmElement.type} />
                <input type="hidden" name={ORIGIN_OSM_ID_PARAM} value={String(selectedOrigin.osmElement.id)} />
              </>
            : selectedOrigin && <input type="hidden" name="origin" value={`${selectedOrigin.lat},${selectedOrigin.lng}`} />}
          {selectedDestination?.facilityId !== undefined
            ? <input type="hidden" name={DESTINATION_FACILITY_ID_PARAM} value={selectedDestination.facilityId} />
            : selectedDestination?.osmElement !== undefined
              ? <>
                  <input type="hidden" name={DESTINATION_OSM_TYPE_PARAM} value={selectedDestination.osmElement.type} />
                  <input type="hidden" name={DESTINATION_OSM_ID_PARAM} value={String(selectedDestination.osmElement.id)} />
                </>
              : selectedDestination && <input type="hidden" name="destination" value={`${selectedDestination.lat},${selectedDestination.lng}`} />}
          <DateTimeSelector stepNumber={3} />
          <fieldset className="fieldset min-w-0 w-full border border-line rounded-box bg-base-200 p-4 text-base">
            <StepLegend number={4} label="優先条件" />
            {[{ value: false, label: "なるべく歩きたくない、時間がかかってもいい" }, { value: true, label: "歩いてもいい、早く着きたい" }].map(option => (
              <label key={String(option.value)} className="flex items-center gap-2 text-base cursor-pointer">
                <input type="radio" className="radio shrink-0" name="prioritizeSpeed" value={String(option.value)} checked={prioritizeSpeed === option.value} onChange={() => selectPriority(option.value)} />
                <RubyText>{option.label}</RubyText>
              </label>
            ))}
          </fieldset>
          {unsearchable && (
            <p role="alert" className="text-base font-medium">
              <RubyText>{UNSEARCHABLE_MESSAGE}</RubyText>
            </p>
          )}
          <Button type="submit" testId="search-route" disabled={unsearchable}>経路を検索</Button>
        </form>
        <SiteNotice />
        <p className="text-base"><RubyText><a href="https://kazaguruma.bus-go.com/sp/sp-busgo.php" target="_blank" rel="noopener noreferrer" className="link">最新の運行情報はこちら【千代田区公式】</a></RubyText></p>
      </div>
    </div>
  );
}
