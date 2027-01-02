import type { MetadataRoute } from "next";

export interface SitemapLocationCategory {
  categoryId: string;
  locations: ReadonlyArray<{ id: string }>;
}

interface StaticEntry {
  path: string;
  changeFrequency: NonNullable<
    MetadataRoute.Sitemap[number]["changeFrequency"]
  >;
  priority: number;
}

const STATIC_ENTRIES: StaticEntry[] = [
  { path: "", changeFrequency: "weekly", priority: 1 },
  { path: "/beginners-guide", changeFrequency: "monthly", priority: 0.8 },
  { path: "/usage", changeFrequency: "monthly", priority: 0.7 },
  { path: "/site-guide", changeFrequency: "monthly", priority: 0.6 },
  { path: "/award", changeFrequency: "yearly", priority: 0.6 },
  { path: "/license", changeFrequency: "yearly", priority: 0.5 },
];

function normalizeOrigin(appUrl: string): string {
  return appUrl.trim().replace(/\/+$/u, "");
}

export function buildSitemapEntries(
  appUrl: string,
  categories: ReadonlyArray<SitemapLocationCategory>,
): MetadataRoute.Sitemap {
  const origin = normalizeOrigin(appUrl);
  if (origin.length === 0) {
    return [];
  }

  const entries: MetadataRoute.Sitemap = [
    ...STATIC_ENTRIES.map(({ path, changeFrequency, priority }) => ({
      url: `${origin}${path}`,
      changeFrequency,
      priority,
    })),
    ...categories.map((category) => ({
      url: `${origin}/locations/${encodeURIComponent(category.categoryId)}`,
      changeFrequency: "monthly" as const,
    })),
    ...categories.flatMap((category) =>
      category.locations.map((location) => ({
        url: `${origin}/locations/location-detail/${encodeURIComponent(location.id)}`,
        changeFrequency: "monthly" as const,
      })),
    ),
  ];

  const seen = new Set<string>();
  return entries.filter((entry) => {
    if (seen.has(entry.url)) {
      return false;
    }
    seen.add(entry.url);
    return true;
  });
}
