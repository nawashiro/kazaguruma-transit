import type { Location } from "@/types/core";

export type RoutePlaceRole = "origin" | "destination";

/** 地点の役割を、読み上げと文面に使う日本語の語へ対応づける。 */
export const ROUTE_PLACE_ROLE_LABEL: Record<RoutePlaceRole, string> = {
  origin: "出発地",
  destination: "目的地",
};

/** 結果ページの地点行に出す表記。主表示と副表示に分けて持つ。 */
export interface RoutePlaceDisplay {
  role: RoutePlaceRole;
  /** 主表示。名前、住所、座標の順に採る。 */
  label: string;
  /** 主表示と別に示す住所。主表示と同じ値のときは持たない。 */
  address?: string;
  /** 主表示が地点索引（OSM）から得た名前か。読みを保証できないため、ルビの対象にしない。 */
  labelFromLocationIndex?: boolean;
}

export function formatRoutePlaceCoordinates(lat: number, lng: number): string {
  return `緯度: ${lat.toFixed(6)}, 経度: ${lng.toFixed(6)}`;
}

function nonEmpty(value: string | null | undefined): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : value;
}

/**
 * 地点行の表記を決める。名前があれば名前を主表示にし、住所を副表示に置く。
 * 名前がなければ住所を主表示にし、住所もなければ座標を主表示にする。
 */
export function createRoutePlaceDisplay(
  role: RoutePlaceRole,
  point: Pick<Location, "lat" | "lng">,
  address: string | null | undefined,
  name?: string | null,
  nameFromLocationIndex = false,
): RoutePlaceDisplay {
  const nameLabel = nonEmpty(name);
  const label = nameLabel ?? nonEmpty(address);
  const coordinates = formatRoutePlaceCoordinates(point.lat, point.lng);
  if (label === undefined) {
    return { role, label: coordinates };
  }
  const display: RoutePlaceDisplay = { role, label };
  const secondary = nonEmpty(address);
  if (secondary !== undefined && secondary !== label) {
    display.address = secondary;
  }
  if (nameLabel !== undefined && nameFromLocationIndex) {
    display.labelFromLocationIndex = true;
  }
  return display;
}
