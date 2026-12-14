import type { ReactNode } from "react";
import { Accessibility } from "lucide-react";
import { OpenStreetMapAttribution } from "@/components/features/OpenStreetMapAttribution";
import {
  getWheelchairStatus,
  type OsmElementRef,
  type WheelchairState,
  type WheelchairTag,
} from "@/lib/location/wheelchair-status";
import RubyText from "@/lib/ruby/RubyText";

function WheelchairStatusBadge({ state }: { state: WheelchairState }) {
  return (
    <span
      className={`badge badge-lg text-xl font-bold whitespace-nowrap ${
        state === "全面"
          ? "badge-success"
          : state === "一部"
            ? "badge-warning"
            : state === "非対応"
              ? "badge-error"
              : "badge-neutral"
      }`}
    >
      <Accessibility aria-hidden="true" className="size-6" />
      <span className="sr-only">車いす</span>
      <span className="text-xl"><RubyText>{state}</RubyText></span>
    </span>
  );
}

type HeadingTag = "h2" | "h3";

function SectionHeading({
  id,
  level,
  children,
}: {
  id: string;
  level: HeadingTag;
  children: ReactNode;
}) {
  const Tag = level;
  return (
    <Tag
      id={id}
      className={`mb-4 ${level === "h2" ? "text-xl font-bold" : "text-lg font-medium"}`}
    >
      <RubyText>{children}
    </RubyText></Tag>
  );
}

export function WheelchairInfoBlock({
  wheelchair,
  osmElement,
  headingLevel = "h2",
}: {
  wheelchair: WheelchairTag | string | undefined;
  osmElement?: OsmElementRef;
  headingLevel?: HeadingTag;
}) {
  const status = getWheelchairStatus(wheelchair, osmElement);

  return (
    <section aria-labelledby="wheelchair-heading">
      <SectionHeading id="wheelchair-heading" level={headingLevel}>
        車いす情報
      </SectionHeading>
      <div className="flex flex-wrap items-center gap-2">
        <WheelchairStatusBadge state={status.state} />
        <p className="text-base"><RubyText>{status.description}</RubyText></p>
      </div>
      <p className="mt-2">
        <a
          href={status.referenceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-secondary h-auto min-h-[44px] gap-0 rounded-full px-4 whitespace-normal text-base dark:rounded-sm"
        >
          <span className="text-base">
            <RubyText>{status.linkLabelMain}
            {status.linkLabelSub}
          </RubyText></span>
          <span className="sr-only">（新しいタブで開きます）</span>
        </a>
      </p>
      <OpenStreetMapAttribution />
    </section>
  );
}

export function BarrierInfoBlock({
  relatedPages,
  headingLevel = "h2",
}: {
  relatedPages?: Array<{ name: string; url: string }>;
  headingLevel?: HeadingTag;
}) {
  if (relatedPages === undefined || relatedPages.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="barrier-heading">
      <SectionHeading id="barrier-heading" level={headingLevel}>
        バリアフリー情報
      </SectionHeading>
      <ul className="space-y-2">
        {relatedPages.map((page) => (
          <li key={page.url}>
            <a
              href={page.url}
              target="_blank"
              rel="noopener noreferrer"
              className="link text-base"
            >
              <RubyText>{page.name}</RubyText>
              <span className="sr-only">（新しいタブで開きます）</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function BarrierDetailBlock({
  wheelchair,
  osmElement,
  relatedPages,
  headingLevel = "h2",
}: {
  wheelchair: WheelchairTag | string | undefined;
  osmElement?: OsmElementRef;
  relatedPages?: Array<{ name: string; url: string }>;
  headingLevel?: HeadingTag;
}) {
  return (
    <>
      <WheelchairInfoBlock
        wheelchair={wheelchair}
        osmElement={osmElement}
        headingLevel={headingLevel}
      />
      <BarrierInfoBlock
        relatedPages={relatedPages}
        headingLevel={headingLevel}
      />
    </>
  );
}

export function BarrierBadge({
  wheelchair,
}: {
  wheelchair: WheelchairTag | string | undefined;
}) {
  const state: WheelchairState =
    wheelchair === "yes"
      ? "全面"
      : wheelchair === "limited"
        ? "一部"
        : wheelchair === "no"
          ? "非対応"
          : "情報なし";
  return <WheelchairStatusBadge state={state} />;
}
