import {
  createRoutePlaceDisplay,
  formatRoutePlaceCoordinates,
} from "../route-place-display";

const POINT = { lat: 35.694123, lng: 139.752987 };

describe("地点表記", () => {
  it("逆引きできた住所を主表示にする", () => {
    expect(
      createRoutePlaceDisplay("origin", POINT, "千代田区麹町1丁目3番"),
    ).toEqual({
      role: "origin",
      label: "千代田区麹町1丁目3番",
    });
  });

  it("住所がなければ緯度と経度を主表示にする", () => {
    const place = createRoutePlaceDisplay("destination", POINT, null);

    expect(place.label).toBe(
      formatRoutePlaceCoordinates(POINT.lat, POINT.lng),
    );
    expect(place.label).toBe("緯度: 35.694123, 経度: 139.752987");
    expect(place.address).toBeUndefined();
  });

  it("名前があるときは名前を主表示にし、住所を副表示にする", () => {
    expect(
      createRoutePlaceDisplay(
        "destination",
        POINT,
        "千代田区九段南1丁目2番",
        "千代田区役所",
      ),
    ).toEqual({
      role: "destination",
      label: "千代田区役所",
      address: "千代田区九段南1丁目2番",
    });
  });

  it("逆引きできなくても名前を主表示にする", () => {
    const place = createRoutePlaceDisplay(
      "destination",
      POINT,
      null,
      "麹町出張所",
    );

    expect(place.label).toBe("麹町出張所");
    expect(place.address).toBeUndefined();
  });

  it("空の名前と住所は主表示に使わない", () => {
    const place = createRoutePlaceDisplay("origin", POINT, "  ", "  ");

    expect(place.label).toBe("緯度: 35.694123, 経度: 139.752987");
    expect(place.address).toBeUndefined();
  });

  it("地点索引から得た名前にはルビ対象にしない目印を付ける", () => {
    expect(
      createRoutePlaceDisplay(
        "destination",
        POINT,
        "千代田区神田錦町三丁目10番",
        "神田警察署",
        true,
      ),
    ).toEqual({
      role: "destination",
      label: "神田警察署",
      address: "千代田区神田錦町三丁目10番",
      labelFromLocationIndex: true,
    });
  });

  it("名前を主表示にしないときは目印を付けない", () => {
    const place = createRoutePlaceDisplay(
      "origin",
      POINT,
      "千代田区麹町1丁目3番",
      undefined,
      true,
    );

    expect(place.labelFromLocationIndex).toBeUndefined();
  });
});
