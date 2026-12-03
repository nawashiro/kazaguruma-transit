import type { Metadata } from "next";
import { SITE_DESCRIPTION } from "./site-description";

const SITE_TITLE = "風ぐるま乗換案内【非公式】";
const SITE_KEYWORDS =
  "風ぐるま, 千代田区, 福祉交通, 乗換案内, 時刻表, バス, 地域交通, バリアフリー";

export function createSiteMetadata(appUrl: string): Metadata {
  return {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    keywords: SITE_KEYWORDS,
    authors: [{ name: "Nawashiro" }],
    openGraph: {
      title: SITE_TITLE,
      description: SITE_DESCRIPTION,
      url: appUrl || undefined,
      locale: "ja_JP",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: SITE_TITLE,
      description: SITE_DESCRIPTION,
    },
    alternates: {
      canonical: appUrl || undefined,
    },
  };
}
