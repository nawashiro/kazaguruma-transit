import { WheelchairInfoBlock } from "./BarrierAccessibility";
import type { OsmElementRef } from "@/lib/location/wheelchair-status";

/**
 * 施設データのレコードを持たないOSM要素の目的地。写真と関連リンクは
 * OSMに無いため出さず、名前・車いす情報・編集リンク・出典だけを並べる。
 */
export default function OsmDestinationSection({
  name,
  wheelchair,
  osmElement,
}: {
  name: string;
  wheelchair: "yes" | "limited" | "no" | null | undefined;
  osmElement: OsmElementRef;
}) {
  return (
    <section aria-labelledby="destination-facility-heading" className="text-base">
      <h2
        id="destination-facility-heading"
        className="text-xl font-bold ruby-text break-words"
      >
        {name}
      </h2>
      <div className="mt-4 space-y-8">
        <WheelchairInfoBlock
          wheelchair={wheelchair}
          osmElement={osmElement}
          headingLevel="h3"
        />
      </div>
    </section>
  );
}
