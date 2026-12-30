import { Accessibility } from "lucide-react";
import { OpenStreetMapAttribution } from "@/components/features/OpenStreetMapAttribution";
import {
  SlopeWarning,
  StepsWarning,
  WalkDistance,
} from "@/components/features/WalkDistance";
import type { NearbyToilet } from "@/lib/location/nearby-toilets";
import { getToiletWheelchairStatus } from "@/lib/location/toilet-wheelchair";
import { generateGoogleMapPointLink } from "@/utils/maps";
import RubyText from "@/lib/ruby/RubyText";

type ToiletNameHeadingLevel = "h3" | "h4";

function ToiletRow({
  toilet,
  headingLevel,
}: {
  toilet: NearbyToilet;
  headingLevel: ToiletNameHeadingLevel;
}) {
  const status = getToiletWheelchairStatus(toilet.wheelchair, toilet.element);
  const badgeClass =
    toilet.wheelchair === "yes"
      ? "badge-success"
      : toilet.wheelchair === "limited"
        ? "badge-warning"
        : toilet.wheelchair === "no"
          ? "badge-error"
          : "badge-neutral";
  const mapUrl = generateGoogleMapPointLink(toilet.lat, toilet.lng);
  const osmUrl = `https://www.openstreetmap.org/${toilet.element.type}/${toilet.element.id}`;
  const displayName = toilet.name ?? "トイレ";
  const namePrefix = toilet.name === null ? "" : `${toilet.name} `;
  const NameHeading = headingLevel;
  return (
    <li className="list-row items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-1 text-base">
        <NameHeading className="my-2 text-base font-bold">
          <a
            href={osmUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="link"
          >
            <span className="sr-only">{`徒歩${toilet.distanceMeters}m ${status.state}のトイレの`}</span>
            <RubyText>{displayName}</RubyText>
            <span className="sr-only">（OpenStreetMapを開きます）</span>
            <span className="sr-only">（新しいタブで開きます）</span>
          </a>
        </NameHeading>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`badge badge-lg whitespace-nowrap text-base font-bold ${badgeClass}`}
          >
            <Accessibility aria-hidden="true" className="size-5" />
            <span><RubyText>{status.state}</RubyText></span>
          </span>
          {toilet.accessCustomers && (
            <span className="badge badge-lg whitespace-nowrap text-base badge-warning">
              <RubyText>利用条件あり</RubyText>
            </span>
          )}
          {toilet.fee && (
            <span className="badge badge-lg whitespace-nowrap text-base badge-warning">
              <RubyText>有料</RubyText>
            </span>
          )}
        </div>
        <p className="flex flex-wrap items-center gap-2 text-base">
          <span className="whitespace-nowrap">
            <RubyText>徒歩</RubyText>
            <WalkDistance walkMeters={toilet.distanceMeters} />
          </span>
          <a
            href={mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="link text-base"
          >
            <span className="sr-only">{`${namePrefix}徒歩${toilet.distanceMeters}m ${status.state}のトイレを`}</span>
            <RubyText>Googleマップ</RubyText>
            <span className="sr-only">（新しいタブで開きます）</span>
          </a>
        </p>
        {toilet.hasSteps && (
          <p className="flex flex-wrap items-center gap-2 text-base">
            <StepsWarning containsSteps />
          </p>
        )}
        {toilet.hasSteepSlope && (
          <p className="flex flex-wrap items-center gap-2 text-base">
            <SlopeWarning containsSteepSlope />
          </p>
        )}
        <p>
          <a
            href={status.referenceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="link inline-block text-base"
          >
            <span className="sr-only">{`${namePrefix}徒歩${toilet.distanceMeters}m ${status.state}のトイレの`}</span>
            <RubyText>{`${status.linkLabelMain}${status.linkLabelSub}`}</RubyText>
            <span className="sr-only">（新しいタブで開きます）</span>
          </a>
        </p>
      </div>
    </li>
  );
}

export function NearbyToiletList({
  toilets,
  label = "近くのトイレ",
  headingLevel = "h3",
}: {
  toilets: NearbyToilet[];
  label?: string;
  headingLevel?: ToiletNameHeadingLevel;
}) {
  if (toilets.length === 0) {
    return null;
  }
  return (
    <ul className="list text-base" aria-label={label}>
      {toilets.map((toilet) => (
        <ToiletRow
          key={`${toilet.element.type}/${toilet.element.id}`}
          toilet={toilet}
          headingLevel={headingLevel}
        />
      ))}
    </ul>
  );
}

export function NearbyToiletSection({ toilets }: { toilets: NearbyToilet[] }) {
  if (toilets.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="nearby-toilets-heading">
      <h2 id="nearby-toilets-heading" className="mb-4 text-xl font-bold">
        <RubyText>近くのトイレ</RubyText>
      </h2>
      <NearbyToiletList toilets={toilets} />
      <OpenStreetMapAttribution />
    </section>
  );
}
