/**
 * 人間が確認するためのウェブ画面の絶対URLを、`appUrl`を起点に組み立てる。
 * 画面のパスは既存のページのルートと同じ形にする。
 */
import { buildRouteResultsUrl, type RouteSearchQuery } from "@/lib/transit/route-search-query";
import { buildDiscussionNaddr } from "@/lib/nostr/naddr-utils";

export interface DiscussionRef {
  dTag: string;
  authorPubkey: string;
  relays?: string[];
}

function baseUrl(appUrl: string): string {
  const trimmed = appUrl.trim();
  if (trimmed.length === 0) {
    throw new Error("appUrlが空です");
  }
  return trimmed.replace(/\/+$/u, "");
}

export function buildRoutePageUrl(
  appUrl: string,
  query: RouteSearchQuery,
): string {
  return `${baseUrl(appUrl)}${buildRouteResultsUrl(query)}`;
}

export function buildPlaceDetailUrl(appUrl: string, locationId: string): string {
  return `${baseUrl(appUrl)}/locations/location-detail/${encodeURIComponent(locationId)}`;
}

export function buildPlaceCategoryUrl(
  appUrl: string,
  categoryId: string,
): string {
  return `${baseUrl(appUrl)}/locations/${encodeURIComponent(categoryId)}`;
}

export function buildDiscussionUrl(appUrl: string, ref: DiscussionRef): string {
  const naddr = buildDiscussionNaddr(ref.authorPubkey, ref.dTag, ref.relays);
  return `${baseUrl(appUrl)}/discussions/${naddr}`;
}

export function buildDiscussionListUrl(appUrl: string): string {
  return `${baseUrl(appUrl)}/discussions`;
}

export function buildLicenseUrl(appUrl: string): string {
  return `${baseUrl(appUrl)}/license`;
}
