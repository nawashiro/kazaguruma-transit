const UUID_URN_PATTERN =
  /^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

/**
 * 目的地の施設IDを表すクエリパラメーター名。`0f05` は施設データセット
 * （chiyoda_city_main_facilities）の略称。
 */
export const DESTINATION_FACILITY_ID_PARAM = "destination_0f05_id";

export function isFacilityId(value: unknown): value is string {
  return typeof value === "string" && UUID_URN_PATTERN.test(value);
}

/** 施設詳細から入力画面へ渡す、施設IDだけを目的地にするリンク。 */
export function buildFacilityDestinationHref(facilityId: string): string {
  return `/?${DESTINATION_FACILITY_ID_PARAM}=${encodeURIComponent(facilityId)}`;
}
