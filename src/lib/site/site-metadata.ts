import type { Metadata } from "next";
import { SITE_DESCRIPTION } from "./site-description";

const SITE_TITLE = "風ぐるま乗換案内【非公式】";
const SITE_KEYWORDS =
  "風ぐるま, 千代田区, 福祉交通, 乗換案内, 時刻表, バス, 地域交通, バリアフリー";
const SITE_LOCALE = "ja_JP";
const SITE_TYPE = "website";

export interface PageMetadataInput {
  path: string;
  title: string;
  description?: string;
  keywords?: string;
  openGraphTitle?: string;
  openGraphDescription?: string;
}

function toMetadataBase(appUrl: string): URL | undefined {
  if (appUrl.trim().length === 0) {
    return undefined;
  }

  try {
    return new URL(appUrl);
  } catch {
    return undefined;
  }
}

export function createSiteMetadata(appUrl: string): Metadata {
  const metadataBase = toMetadataBase(appUrl);

  return {
    ...(metadataBase ? { metadataBase } : {}),
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    keywords: SITE_KEYWORDS,
    authors: [{ name: "Nawashiro" }],
    openGraph: {
      title: SITE_TITLE,
      description: SITE_DESCRIPTION,
      locale: SITE_LOCALE,
      type: SITE_TYPE,
    },
    twitter: {
      card: "summary_large_image",
      title: SITE_TITLE,
      description: SITE_DESCRIPTION,
    },
  };
}

export function createPageMetadata({
  path,
  title,
  description,
  keywords,
  openGraphTitle,
  openGraphDescription,
}: PageMetadataInput): Metadata {
  const resolvedOpenGraphTitle = openGraphTitle ?? title;
  const resolvedOpenGraphDescription = openGraphDescription ?? description;

  return {
    title,
    ...(description ? { description } : {}),
    ...(keywords ? { keywords } : {}),
    alternates: { canonical: path },
    openGraph: {
      title: resolvedOpenGraphTitle,
      ...(resolvedOpenGraphDescription
        ? { description: resolvedOpenGraphDescription }
        : {}),
      url: path,
      locale: SITE_LOCALE,
      type: SITE_TYPE,
    },
  };
}

export function createHomeMetadata(): Metadata {
  return createPageMetadata({
    path: "/",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    keywords: SITE_KEYWORDS,
  });
}

export function createNoIndexMetadata(title: string): Metadata {
  return {
    title,
    robots: { index: false },
  };
}
