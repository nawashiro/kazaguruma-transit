import { BarrierDetailBlock } from "./BarrierAccessibility";
import { LocationImageFigure } from "./LocationImageFigure";
import { isAbsoluteHttpUrl } from "@/lib/location/location-image";
import type { RouteDestinationFacility } from "@/types/route-facility";
import RubyText from "@/lib/ruby/RubyText";

function hasNonEmptyText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * 結果ページの経路の下に置く目的地の施設情報。施設名をh2にし、写真と車いす情報、
 * 関連リンクをその下の階層に並べる。
 */
export default function DestinationFacilitySection({
  facility,
}: {
  facility: RouteDestinationFacility;
}) {
  const relatedPages = (facility.relatedPages ?? []).filter(
    (page) => hasNonEmptyText(page.name) && isAbsoluteHttpUrl(page.url),
  );

  return (
    <section aria-labelledby="destination-facility-heading" className="text-base">
      <h2
        id="destination-facility-heading"
        className="text-xl font-bold break-words"
      >
        <RubyText>{facility.name}
      </RubyText></h2>
      <div className="mt-4 space-y-8">
        <LocationImageFigure location={facility} loading="lazy" compact />
        <BarrierDetailBlock
          wheelchair={facility.wheelchair}
          osmElement={facility.osmElement}
          relatedPages={relatedPages}
          headingLevel="h3"
        />
      </div>
    </section>
  );
}
