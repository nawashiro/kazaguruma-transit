import type { LocationAccess } from "@/lib/location/location-access";
import { LocationAccessSheetExport } from "./LocationAccessSheetExport";
import { generateGoogleMapDirectionLink } from "@/utils/maps";
import { hasWalkWarning } from "@/lib/transit/walk-access-level";
import {
  SlopeWarning,
  StepsWarning,
  WalkDistance,
  WalkWarning,
} from "./WalkDistance";

/** 道のりの障害がないときに置く文言。バッジで示す状態がないことを文字で補う。 */
const NO_OBSTACLE_NOTE = "階段も勾配8%を超える坂もありません。";

const WALK_LINK_LABEL = "徒歩で移動(Googleマップ)";

export function LocationAccessSection({
  access,
  facilityName,
}: {
  access: LocationAccess;
  facilityName: string;
}) {
  const href = generateGoogleMapDirectionLink(
    access.stop.lat,
    access.stop.lng,
    access.facility.lat,
    access.facility.lng,
  );
  const hasObstacle = access.hasSteps || access.hasSteepSlope;

  return (
    <section aria-labelledby="nearest-stop-heading">
      <h2 id="nearest-stop-heading" className="mb-4 text-xl font-bold ruby-text">
        最寄りのバス停
      </h2>
      <dl className="list text-base">
        <div className="list-row items-center">
          <dt className="text-base ruby-text">バス停</dt>
          <dd className="text-base">{access.stop.name}</dd>
        </div>
        <div className="list-row items-center">
          <dt className="text-base ruby-text">徒歩距離</dt>
          <dd className="text-base">
            <span className="flex flex-wrap items-center gap-2">
              {hasWalkWarning(access.walkMeters) && (
                <WalkWarning walkMeters={access.walkMeters} />
              )}
              <WalkDistance walkMeters={access.walkMeters} />
            </span>
          </dd>
        </div>
        <div className="list-row items-start">
          <dt className="text-base ruby-text">道のり</dt>
          <dd className="text-base">
            {hasObstacle ? (
              <ul className="flex flex-col gap-2">
                {access.hasSteps && (
                  <li className="flex flex-wrap items-center gap-2">
                    <StepsWarning containsSteps={access.hasSteps} />
                  </li>
                )}
                {access.hasSteepSlope && (
                  <li className="flex flex-wrap items-center gap-2">
                    <SlopeWarning containsSteepSlope={access.hasSteepSlope} />
                  </li>
                )}
              </ul>
            ) : (
              <p className="ruby-text">{NO_OBSTACLE_NOTE}</p>
            )}
          </dd>
        </div>
        <div className="list-row items-start">
          <dt className="text-base ruby-text">徒歩経路</dt>
          <dd className="text-base">
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="link inline-flex min-h-[44px] items-center text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {WALK_LINK_LABEL}
              <span className="sr-only">（新しいタブで開きます）</span>
            </a>
            <span className="mt-2 block">
              <LocationAccessSheetExport
                facilityName={facilityName}
                access={access}
              />
            </span>
          </dd>
        </div>
      </dl>
    </section>
  );
}
