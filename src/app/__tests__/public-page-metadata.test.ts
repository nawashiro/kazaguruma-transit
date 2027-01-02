import { metadata as guideMetadata } from "@/app/beginners-guide/layout";
import { metadata as usageMetadata } from "@/app/usage/layout";
import { metadata as awardMetadata } from "@/app/award/layout";
import { metadata as licenseMetadata } from "@/app/license/page";
import { metadata as siteGuideMetadata } from "@/app/site-guide/page";
import type { Metadata } from "next";

function openGraphType(metadata: Metadata): string | undefined {
  const openGraph = metadata.openGraph;
  return openGraph && "type" in openGraph ? openGraph.type : undefined;
}

const pages = [
  { path: "/beginners-guide", metadata: guideMetadata },
  { path: "/usage", metadata: usageMetadata },
  { path: "/award", metadata: awardMetadata },
  { path: "/license", metadata: licenseMetadata },
  { path: "/site-guide", metadata: siteGuideMetadata },
];

describe("公開ページのmetadata", () => {
  it.each(pages)(
    "$path のcanonicalとog:urlが自分自身を指す",
    ({ path, metadata }) => {
      expect(metadata.alternates?.canonical).toBe(path);
      expect(metadata.openGraph?.url).toBe(path);
    },
  );

  it.each(pages)(
    "$path がサイト共通のOpen Graph属性を保つ",
    ({ metadata }) => {
      expect(metadata.openGraph?.locale).toBe("ja_JP");
      expect(openGraphType(metadata)).toBe("website");
      expect(metadata.openGraph?.title).toBeTruthy();
    },
  );

  it("/site-guide はインデックスを許可する", () => {
    expect(siteGuideMetadata.robots).toBeUndefined();
  });
});
