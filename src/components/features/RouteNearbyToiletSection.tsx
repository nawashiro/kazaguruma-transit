import { NearbyToiletList } from "./NearbyToiletList";
import { OpenStreetMapAttribution } from "./OpenStreetMapAttribution";
import RouteToiletHashOpener from "./RouteToiletHashOpener";
import type { RouteToiletGroup } from "@/lib/location/route-toilet-groups";
import RubyText from "@/lib/ruby/RubyText";

export function RouteNearbyToiletSection({
  groups,
}: {
  groups: RouteToiletGroup[];
}) {
  if (groups.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="route-toilets-heading" className="text-base">
      <h2 id="route-toilets-heading" className="mb-4 text-xl font-bold">
        <RubyText>トイレ</RubyText>
      </h2>
      <RouteToiletHashOpener />
      <div className="space-y-6">
        {groups.map((group) => (
          <details
            key={group.id}
            id={group.id}
            aria-labelledby={`${group.id}-heading`}
            className="collapse collapse-arrow border border-line bg-base-100"
          >
            <summary className="collapse-title">
              <h3
                id={`${group.id}-heading`}
                className="text-lg font-medium"
              >
                {group.ruby ? <RubyText>{group.heading}</RubyText> : group.heading}
              </h3>
            </summary>
            <div className="collapse-content">
              <NearbyToiletList
                toilets={group.toilets}
                label={`${group.heading}のトイレ`}
                headingLevel="h4"
              />
            </div>
          </details>
        ))}
      </div>
      <OpenStreetMapAttribution />
    </section>
  );
}
