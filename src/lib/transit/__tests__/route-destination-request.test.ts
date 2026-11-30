import { DESTINATION_FACILITY_ID_PARAM } from "@/lib/location/facility-id";
import { parseRouteDestinationRequest } from "../route-destination-request";

const FACILITY_ID = "urn:uuid:00000000-0000-4000-8000-000000000001";

function request(search: string) {
  return parseRouteDestinationRequest(new URLSearchParams(search));
}

describe("結果URLの目的地指定", () => {
  it("座標だけを受け付ける", () => {
    expect(request("destination=35.7%2C139.78")).toEqual({
      status: "coordinates",
      destination: { lat: 35.7, lng: 139.78 },
    });
  });

  it("施設IDだけを受け付ける", () => {
    expect(
      request(`${DESTINATION_FACILITY_ID_PARAM}=${encodeURIComponent(FACILITY_ID)}`),
    ).toEqual({ status: "facility-id", facilityId: FACILITY_ID });
  });

  it.each([
    [
      "座標と施設IDを併記する",
      `destination=35.7%2C139.78&${DESTINATION_FACILITY_ID_PARAM}=${encodeURIComponent(FACILITY_ID)}`,
    ],
    [
      "施設IDが空で座標がある",
      `destination=35.7%2C139.78&${DESTINATION_FACILITY_ID_PARAM}=`,
    ],
    [
      "施設IDが空",
      `${DESTINATION_FACILITY_ID_PARAM}=`,
    ],
    [
      "施設IDを重複して指定する",
      `${DESTINATION_FACILITY_ID_PARAM}=${encodeURIComponent(FACILITY_ID)}&${DESTINATION_FACILITY_ID_PARAM}=${encodeURIComponent(FACILITY_ID)}`,
    ],
    [
      "施設IDがurn:uuid形式ではない",
      `${DESTINATION_FACILITY_ID_PARAM}=kanda-city-office`,
    ],
    ["目的地がない", ""],
  ])("%s場合は条件不正にする", (_label, search) => {
    const result = request(search);

    expect(result.status).toBe("invalid");
    if (result.status !== "invalid") {
      return;
    }
    expect(result.message).toMatch(/[ぁ-んァ-ン一-龯]/u);
  });
});
