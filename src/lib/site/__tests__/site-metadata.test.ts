import {
  createHomeMetadata,
  createNoIndexMetadata,
  createPageMetadata,
  createSiteMetadata,
} from "../site-metadata";
import { SITE_DESCRIPTION } from "../site-description";
import type { Metadata } from "next";

function openGraphType(metadata: Metadata): string | undefined {
  const openGraph = metadata.openGraph;
  return openGraph && "type" in openGraph ? openGraph.type : undefined;
}

const APP_URL = "https://example.test";

describe("サイトのmetadata", () => {
  it("3つの説明文を正本へそろえる", () => {
    const metadata = createSiteMetadata(APP_URL);

    expect(metadata.description).toBe(SITE_DESCRIPTION);
    expect(metadata.openGraph?.description).toBe(SITE_DESCRIPTION);
    expect(metadata.twitter?.description).toBe(SITE_DESCRIPTION);
  });

  it("サイト共通のmetadataはcanonicalを持たない", () => {
    const metadata = createSiteMetadata(APP_URL);

    expect(metadata.alternates).toBeUndefined();
    expect(metadata.openGraph?.url).toBeUndefined();
  });

  it("appUrlをmetadataBaseにする", () => {
    const metadata = createSiteMetadata(APP_URL);

    expect(metadata.metadataBase).toEqual(new URL(APP_URL));
    expect(metadata.openGraph?.locale).toBe("ja_JP");
    expect(openGraphType(metadata)).toBe("website");
  });

  it("appUrlが空ならmetadataBaseを省略する", () => {
    const metadata = createSiteMetadata("");

    expect(metadata.metadataBase).toBeUndefined();
  });

  it("appUrlが絶対URLでなければmetadataBaseを省略する", () => {
    const metadata = createSiteMetadata("example.test");

    expect(metadata.metadataBase).toBeUndefined();
  });

  it("ページのcanonicalとog:urlに同じパスを使う", () => {
    const metadata = createPageMetadata({
      path: "/usage",
      title: "使いかた",
      description: "説明",
    });

    expect(metadata.alternates?.canonical).toBe("/usage");
    expect(metadata.openGraph?.url).toBe("/usage");
    expect(metadata.openGraph?.locale).toBe("ja_JP");
    expect(openGraphType(metadata)).toBe("website");
  });

  it("Open Graphだけ別の文言を使える", () => {
    const metadata = createPageMetadata({
      path: "/beginners-guide",
      title: "ページの題",
      description: "ページの説明",
      openGraphTitle: "OGの題",
      openGraphDescription: "OGの説明",
    });

    expect(metadata.title).toBe("ページの題");
    expect(metadata.description).toBe("ページの説明");
    expect(metadata.openGraph?.title).toBe("OGの題");
    expect(metadata.openGraph?.description).toBe("OGの説明");
  });

  it("トップのcanonicalはルートを指す", () => {
    const metadata = createHomeMetadata();

    expect(metadata.alternates?.canonical).toBe("/");
    expect(metadata.openGraph?.url).toBe("/");
  });

  it("noindexのmetadataはcanonicalを持たずindexを拒否する", () => {
    const metadata = createNoIndexMetadata("ログイン");

    expect(metadata.robots).toEqual({ index: false });
    expect(metadata.alternates).toBeUndefined();
  });
});
