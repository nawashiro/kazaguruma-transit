import { DESTINATION_FACILITY_ID_PARAM } from "@/lib/location/facility-id";
import {
  DESTINATION_OSM_ID_PARAM,
  DESTINATION_OSM_TYPE_PARAM,
  ORIGIN_OSM_ID_PARAM,
  ORIGIN_OSM_TYPE_PARAM,
  parseRouteDestinationRequest,
  parseRouteOriginRequest,
} from "../route-place-request";

const FACILITY_ID = "urn:uuid:00000000-0000-4000-8000-000000000001";

function request(search: string) {
  return parseRouteDestinationRequest(new URLSearchParams(search));
}

function originRequest(search: string) {
  return parseRouteOriginRequest(new URLSearchParams(search));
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

describe("OSM要素の目的地指定", () => {
  it.each(["node", "way", "relation"])("%s を受け付ける", (type) => {
    expect(
      request(
        `${DESTINATION_OSM_TYPE_PARAM}=${type}&${DESTINATION_OSM_ID_PARAM}=3851695361`,
      ),
    ).toEqual({ status: "osm-element", element: { type, id: 3851695361 } });
  });

  it.each([
    ["種別だけがある", `${DESTINATION_OSM_TYPE_PARAM}=node`],
    ["IDだけがある", `${DESTINATION_OSM_ID_PARAM}=1`],
    ["種別が未知である", `${DESTINATION_OSM_TYPE_PARAM}=area&${DESTINATION_OSM_ID_PARAM}=1`],
    ["IDが整数でない", `${DESTINATION_OSM_TYPE_PARAM}=node&${DESTINATION_OSM_ID_PARAM}=1.5`],
    ["IDが0である", `${DESTINATION_OSM_TYPE_PARAM}=node&${DESTINATION_OSM_ID_PARAM}=0`],
    ["IDが負である", `${DESTINATION_OSM_TYPE_PARAM}=node&${DESTINATION_OSM_ID_PARAM}=-3`],
    [
      "種別を重複して指定する",
      `${DESTINATION_OSM_TYPE_PARAM}=node&${DESTINATION_OSM_TYPE_PARAM}=way&${DESTINATION_OSM_ID_PARAM}=1`,
    ],
    [
      "座標と併記する",
      `destination=35.7%2C139.78&${DESTINATION_OSM_TYPE_PARAM}=node&${DESTINATION_OSM_ID_PARAM}=1`,
    ],
    [
      "施設IDと併記する",
      `${DESTINATION_FACILITY_ID_PARAM}=${encodeURIComponent(FACILITY_ID)}&${DESTINATION_OSM_TYPE_PARAM}=node&${DESTINATION_OSM_ID_PARAM}=1`,
    ],
  ])("%s場合は条件不正にする", (_label, search) => {
    const result = request(search);

    expect(result.status).toBe("invalid");
    if (result.status !== "invalid") {
      return;
    }
    expect(result.message).toMatch(/[ぁ-んァ-ン一-龯]/u);
  });
});

describe("結果URLの出発地指定", () => {
  it("座標だけを受け付ける", () => {
    expect(originRequest("origin=35%2C139")).toEqual({
      status: "coordinates",
      origin: { lat: 35, lng: 139 },
    });
  });

  it.each(["node", "way", "relation"])("OSM要素の%sを受け付ける", (type) => {
    expect(
      originRequest(`${ORIGIN_OSM_TYPE_PARAM}=${type}&${ORIGIN_OSM_ID_PARAM}=3851695361`),
    ).toEqual({ status: "osm-element", element: { type, id: 3851695361 } });
  });

  it.each([
    ["座標と要素を併記する", `origin=35%2C139&${ORIGIN_OSM_TYPE_PARAM}=node&${ORIGIN_OSM_ID_PARAM}=1`],
    ["座標が空である", "origin="],
    ["座標を重複して指定する", "origin=35%2C139&origin=35.1%2C139.1"],
    ["座標が緯度と経度の対でない", "origin=35"],
    ["緯度が範囲外である", "origin=91%2C139"],
    ["種別だけがある", `${ORIGIN_OSM_TYPE_PARAM}=node`],
    ["IDだけがある", `${ORIGIN_OSM_ID_PARAM}=1`],
    ["種別が未知である", `${ORIGIN_OSM_TYPE_PARAM}=area&${ORIGIN_OSM_ID_PARAM}=1`],
    ["IDが整数でない", `${ORIGIN_OSM_TYPE_PARAM}=node&${ORIGIN_OSM_ID_PARAM}=1.5`],
    ["IDが0である", `${ORIGIN_OSM_TYPE_PARAM}=node&${ORIGIN_OSM_ID_PARAM}=0`],
    ["IDが負である", `${ORIGIN_OSM_TYPE_PARAM}=node&${ORIGIN_OSM_ID_PARAM}=-3`],
    ["IDを重複して指定する", `${ORIGIN_OSM_TYPE_PARAM}=node&${ORIGIN_OSM_ID_PARAM}=1&${ORIGIN_OSM_ID_PARAM}=2`],
    ["出発地の指定がない", ""],
    ["施設IDを指定する", `origin_0f05_id=${encodeURIComponent(FACILITY_ID)}`],
  ])("%s場合は条件不正にする", (_label, search) => {
    const result = originRequest(search);

    expect(result.status).toBe("invalid");
    if (result.status !== "invalid") {
      return;
    }
    expect(result.message).toMatch(/[ぁ-んァ-ン一-龯]/u);
  });
});
