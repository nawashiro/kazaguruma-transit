import type { MetadataRoute } from "next";
import { appConfig } from "@/lib/config/app-config";
import { loadLocationPageData } from "@/lib/location/location-page-data";
import { buildSitemapEntries } from "@/lib/site/sitemap-entries";

export default function sitemap(): MetadataRoute.Sitemap {
  const data = loadLocationPageData();

  return buildSitemapEntries(
    appConfig.appUrl,
    data.status === "success" ? data.categories : [],
  );
}
