import { render, screen, within } from "@testing-library/react";
import RouteSearchResults from "../RouteSearchResults";
import { createRouteResultViewModel } from "@/lib/transit/route-result-model";
import type { RouteDestinationFacility } from "@/types/route-facility";
import type { RouteNearbyToilets } from "@/lib/location/nearby-toilets";

jest.mock("../RouteResultActions", () => function Actions() { return <button>PDF</button>; });

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}
const query = { origin: { lat: 35, lng: 139 }, destination: { lat: 36, lng: 140 }, time: "2026-07-18T09:30", isDeparture: true, prioritizeSpeed: false };

function destinationNearbyToilets(): RouteNearbyToilets {
  return {
    origin: [],
    byStopId: {},
    destination: [
      {
        element: { type: "node", id: 9 },
        lat: 36,
        lng: 140,
        name: "公衆トイレA",
        distanceMeters: 120,
        wheelchair: "yes",
        accessCustomers: false,
        fee: false,
        hasSteps: false,
        hasSteepSlope: false,
      },
    ],
  };
}

function toiletSectionElement(): HTMLElement {
  const heading = screen.getByRole("heading", { level: 2, name: "トイレ" });
  const section = heading.closest("section");
  if (!(section instanceof HTMLElement)) {
    throw new Error("expected the toilet section");
  }
  return section;
}

function expectToiletAfterFacilityBeforeActions(
  facilitySectionElement: HTMLElement,
): void {
  const toiletSection = toiletSectionElement();
  const pdf = screen.getByRole("button", { name: "PDF" });

  expect(
    facilitySectionElement.compareDocumentPosition(toiletSection) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    toiletSection.compareDocumentPosition(pdf) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
}

const facility: RouteDestinationFacility = {
  id: "urn:uuid:00000000-0000-4000-8000-000000000001",
  name: "千代田区役所",
  lat: 35.694,
  lng: 139.753,
  relatedPages: [
    { name: "東京バリアフリーマップ", url: "https://example.test/bfm" },
  ],
  osmElement: { type: "node", id: 1 },
  wheelchair: "yes",
};

const data = {
  journeys: [
    {
      departure: "09:30:00",
      arrival: "10:15:00",
      duration: 45,
      transfers: 0,
      from: "出発バス停",
      to: "到着バス停",
    },
  ],
  stops: [
    { id: "origin", name: "出発バス停", distance: 0.2, stop_lat: 35, stop_lon: 139 },
    { id: "destination", name: "到着バス停", distance: 0.3, stop_lat: 36, stop_lon: 140 },
  ],
};

function facilitySection(): HTMLElement {
  const heading = screen.getByRole("heading", {
    level: 2,
    name: "千代田区役所",
  });
  const section = heading.closest("section");
  if (!(section instanceof HTMLElement)) {
    throw new Error("expected the facility section");
  }
  return section;
}

it("経路なしの静的本文と入力画面リンクを表示しブラウザ取得しない", () => {
  global.fetch = jest.fn();
  render(<RouteSearchResults result={{ status: "success", query, routeInfo: createRouteResultViewModel(undefined, query.origin, query.destination) }} />);
  expect(screen.getByRole("heading", { name: "ルートが見つかりません" })).toBeInTheDocument();
  expect(screen.queryByRole("button")).toBeNull();
  expect(global.fetch).not.toHaveBeenCalled();
});

it("停留所の徒歩時間は直線距離からではなく経路検索の値を使う", () => {
  const data = {
    journeys: [
      {
        departure: "09:30:00",
        arrival: "10:15:00",
        duration: 45,
        transfers: 0,
        from: "出発バス停",
        to: "到着バス停",
      },
    ],
    stops: [
      { id: "origin", name: "出発バス停", distance: 0.2, walkingTimeMinutes: 6 },
      { id: "destination", name: "到着バス停", distance: 0.3, walkingTimeMinutes: 9 },
    ],
  };
  const routeInfo = createRouteResultViewModel(data, query.origin, query.destination);

  expect(routeInfo.originStop.walkingTimeMinutes).toBe(6);
  expect(routeInfo.destinationStop.walkingTimeMinutes).toBe(9);
  expect(routeInfo.originStop.distance).toBe(0.2);
});

it("案内文の徒歩距離の上限は検索に使った優先条件の値から引く", () => {
  const walking = createRouteResultViewModel(
    { journeys: [], stops: [], blockedBy: { field: "destination", meters: 939, limitMeters: 750 } },
    query.origin,
    query.destination,
  );
  const speedy = createRouteResultViewModel(
    {
      journeys: [],
      stops: [],
      blockedBy: { field: "destination", meters: 1600, limitMeters: 1500 },
    },
    query.origin,
    query.destination,
  );

  const { container, rerender } = render(
    <RouteSearchResults result={{ status: "success", query, routeInfo: walking }} />,
  );
  expect(baseText(container)).toContain(
    "バス停から750m以内の地点を選んでください。",
  );
  expect(baseText(container)).toContain("目的地は最寄りのバス停から徒歩939m");

  rerender(
    <RouteSearchResults result={{ status: "success", query, routeInfo: speedy }} />,
  );
  expect(baseText(container)).toContain(
    "バス停から1500m以内の地点を選んでください。",
  );
  expect(baseText(container)).toContain("目的地は最寄りのバス停から徒歩1600m");
});

it("歩いてもいいで上限を超えたときも、優先条件を変える案内は出さない", () => {
  const speedyQuery = { ...query, prioritizeSpeed: true };
  const blocked = createRouteResultViewModel(
    {
      journeys: [],
      stops: [],
      blockedBy: { field: "destination", meters: 1600, limitMeters: 750 },
    },
    speedyQuery.origin,
    speedyQuery.destination,
  );

  render(
    <RouteSearchResults
      result={{ status: "success", query: speedyQuery, routeInfo: blocked }}
    />,
  );

  expect(baseText(document.body)).not.toContain("優先条件を");
});

it("階段を通る徒歩区間の警告を結果画面へ渡す", () => {
  const data = {
    journeys: [
      {
        departure: "09:30:00",
        arrival: "10:15:00",
        duration: 45,
        transfers: 0,
        from: "出発バス停",
        to: "到着バス停",
      },
    ],
    stops: [
      { id: "origin", name: "出発バス停", distance: 0.2, stop_lat: 35, stop_lon: 139 },
      { id: "destination", name: "到着バス停", distance: 0.3, stop_lat: 36, stop_lon: 140 },
    ],
    originWalkMeters: 320,
    destinationWalkMeters: 120,
    originWalkHasSteps: true,
    destinationWalkHasSteps: false,
  };
  const { container } = render(<RouteSearchResults result={{ status: "success", query, routeInfo: createRouteResultViewModel(data, query.origin, query.destination) }} />);

  const stepsBadges = [...container.querySelectorAll(".badge")].filter(
    (badge) => baseText(badge) === "階段",
  );
  expect(stepsBadges).toHaveLength(1);
  expect(baseText(container)).toContain(
    "この道には1つ以上の階段があります。",
  );
});

it("経路の下に施設名と施設情報を並べる", () => {
  const routeInfo = createRouteResultViewModel(data, query.origin, query.destination);
  const { container } = render(
    <RouteSearchResults result={{ status: "success", query, routeInfo, facility }} />,
  );

  const routeEnd = container.querySelector("ol");
  if (!(routeEnd instanceof HTMLElement)) {
    throw new Error("expected the route timeline");
  }
  expect(
    routeEnd.compareDocumentPosition(facilitySection()) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(screen.getByRole("button", { name: "PDF" })).toBeInTheDocument();

  const wheelchairSection = within(facilitySection())
    .getByRole("heading", { level: 3, name: "車いす情報" })
    .closest("section");
  expect(wheelchairSection).not.toBeNull();
  expect(
    within(facilitySection()).getByRole("heading", {
      level: 3,
      name: "バリアフリー情報",
    }),
  ).toBeInTheDocument();
  expect(
    within(facilitySection()).getByRole("link", {
      name: /編集する（WheelMapを開きます）/,
    }),
  ).toHaveAttribute("href", "https://wheelmap.org/nodes/1");
});

it("経路が見つからない案内の下にも施設情報を並べる", () => {
  const routeInfo = createRouteResultViewModel(undefined, query.origin, query.destination);
  const blocked = createRouteResultViewModel(
    { journeys: [], stops: [], blockedBy: { field: "destination", meters: 939, limitMeters: 750 } },
    query.origin,
    query.destination,
  );
  const { container, rerender } = render(
    <RouteSearchResults result={{ status: "success", query, routeInfo, facility }} />,
  );
  const missing = container.querySelector('section');
  expect(missing).not.toBeNull();
  expect(
    (missing as HTMLElement).compareDocumentPosition(facilitySection()) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();

  rerender(
    <RouteSearchResults
      result={{ status: "success", query, routeInfo: blocked, facility }}
    />,
  );
  expect(baseText(container)).toContain("目的地は最寄りのバス停から徒歩939m");
  expect(facilitySection()).toBeInTheDocument();
});

it("車いす対応が未登録でも追加する導線を出す", () => {
  render(
    <RouteSearchResults
      result={{
        status: "success",
        query,
        routeInfo: createRouteResultViewModel(undefined, query.origin, query.destination),
        facility: { ...facility, wheelchair: null, relatedPages: [] },
      }}
    />,
  );

  const section = facilitySection();
  expect(baseText(section)).toContain("情報なし");
  expect(baseText(section)).toContain("追加してください。");
  expect(
    within(section).queryByRole("heading", { name: "バリアフリー情報" }),
  ).not.toBeInTheDocument();
});

it("座標で指定した目的地には施設情報を出さない", () => {
  const routeInfo = createRouteResultViewModel(data, query.origin, query.destination);
  render(<RouteSearchResults result={{ status: "success", query, routeInfo }} />);

  expect(
    screen.queryByRole("heading", { level: 2, name: "千代田区役所" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: "車いす情報" }),
  ).not.toBeInTheDocument();
});

it("OSM要素の目的地は、施設データに対応がなければ名前と車いす情報だけを並べる", () => {
  const routeInfo = createRouteResultViewModel(data, query.origin, query.destination);
  render(
    <RouteSearchResults
      result={{
        status: "success",
        query,
        routeInfo,
        osmElement: { type: "node", id: 3851695361 },
        osmDestination: { name: "神田神社", wheelchair: "yes" },
      }}
    />,
  );

  const heading = screen.getByRole("heading", { level: 2, name: "神田神社" });
  const section = heading.closest("section");
  if (!(section instanceof HTMLElement)) {
    throw new Error("expected the OSM destination section");
  }
  expect(baseText(section)).toContain("全面");
  expect(heading.querySelector("ruby")).toBeNull();
  expect(
    within(section)
      .getByRole("heading", { level: 3, name: "車いす情報" })
      .querySelector("ruby"),
  ).not.toBeNull();
  expect(
    within(section).getByRole("link", { name: /編集する（WheelMapを開きます）/ }),
  ).toHaveAttribute("href", "https://wheelmap.org/nodes/3851695361");
  expect(
    within(section).queryByRole("heading", { name: "バリアフリー情報" }),
  ).not.toBeInTheDocument();
  expect(section.querySelector("img")).toBeNull();
});

it("relation のOSM要素はOpenStreetMapの要素ページを開く", () => {
  const routeInfo = createRouteResultViewModel(data, query.origin, query.destination);
  render(
    <RouteSearchResults
      result={{
        status: "success",
        query,
        routeInfo,
        osmElement: { type: "relation", id: 17416865 },
        osmDestination: { name: "外濠公園" },
      }}
    />,
  );

  const heading = screen.getByRole("heading", { level: 2, name: "外濠公園" });
  const section = heading.closest("section");
  if (!(section instanceof HTMLElement)) {
    throw new Error("expected the OSM destination section");
  }
  expect(baseText(section)).toContain("情報なし");
  expect(
    within(section).getByRole("link", { name: /編集する（OpenStreetMapを開きます）/ }),
  ).toHaveAttribute(
    "href",
    "https://www.openstreetmap.org/relation/17416865",
  );
});

it("OSM要素の出発地は地点行にだけ名前を出し、施設情報の欄を描かない", () => {
  const routeInfo = createRouteResultViewModel(data, query.origin, query.destination);
  const { container } = render(
    <RouteSearchResults
      result={{
        status: "success",
        query,
        routeInfo: {
          ...routeInfo,
          originPlace: {
            role: "origin",
            label: "千代田区役所",
            address: "千代田区九段南1丁目2番",
          },
        },
      }}
    />,
  );

  expect(baseText(container)).toContain("千代田区役所");
  expect(
    screen.queryByRole("heading", { level: 2, name: "千代田区役所" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: "車いす情報" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: "バリアフリー情報" }),
  ).not.toBeInTheDocument();
  expect(container.querySelector("img")).toBeNull();
  expect(
    screen.queryByRole("link", { name: /編集する（WheelMapを開きます）/ }),
  ).not.toBeInTheDocument();
});

it("徒歩の提案を経路図より前に表示する", () => {
  const routeInfo = {
    ...createRouteResultViewModel(data, query.origin, query.destination),
    directWalkSuggestion: { walkMinutes: 23, walkMeters: 740 },
    directWalkHasSteps: false,
    directWalkHasSteepSlope: false,
  };
  const { container } = render(
    <RouteSearchResults result={{ status: "success", query, routeInfo }} />,
  );

  const heading = screen.getByRole("heading", { level: 2, name: /徒歩/ });
  const routeList = container.querySelector("ol");
  if (!(routeList instanceof HTMLElement)) {
    throw new Error("経路図がありません");
  }
  expect(
    heading.compareDocumentPosition(routeList) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(screen.getByRole("button", { name: "PDF" })).toBeInTheDocument();
  expect(baseText(heading.closest("section"))).toContain(
    "目的地まで徒歩で約23分・約740mです。",
  );
});

it("徒歩の提案が無ければ表示しない", () => {
  render(
    <RouteSearchResults
      result={{
        status: "success",
        query,
        routeInfo: createRouteResultViewModel(data, query.origin, query.destination),
      }}
    />,
  );

  expect(screen.queryByRole("heading", { level: 2, name: /徒歩/ })).toBeNull();
});

it("階段を通る徒歩の提案は注記を添える", () => {
  const routeInfo = {
    ...createRouteResultViewModel(data, query.origin, query.destination),
    directWalkSuggestion: { walkMinutes: 23, walkMeters: 740 },
    directWalkHasSteps: true,
  };
  const { container } = render(<RouteSearchResults result={{ status: "success", query, routeInfo }} />);

  expect(baseText(container)).toContain("この道には1つ以上の階段があります。");
});


describe("経路結果のトイレの節の位置", () => {
  it("施設の目的地ではトイレの節を目的地の施設情報より後、出力操作より前に置く", () => {
    const routeInfo = createRouteResultViewModel(data, query.origin, query.destination);
    render(
      <RouteSearchResults
        result={{ status: "success", query, routeInfo, facility }}
        nearbyToilets={destinationNearbyToilets()}
      />,
    );

    expectToiletAfterFacilityBeforeActions(facilitySection());
  });

  it("OSM要素の目的地でもトイレの節を目的地の施設情報より後、出力操作より前に置く", () => {
    const routeInfo = createRouteResultViewModel(data, query.origin, query.destination);
    render(
      <RouteSearchResults
        result={{
          status: "success",
          query,
          routeInfo,
          osmElement: { type: "node", id: 3851695361 },
          osmDestination: { name: "神田神社", wheelchair: "yes" },
        }}
        nearbyToilets={destinationNearbyToilets()}
      />,
    );

    const heading = screen.getByRole("heading", { level: 2, name: "神田神社" });
    const section = heading.closest("section");
    if (!(section instanceof HTMLElement)) {
      throw new Error("expected the OSM destination section");
    }
    expectToiletAfterFacilityBeforeActions(section);
  });

  it("施設情報の無い座標の目的地ではトイレの節を経路図より後、出力操作より前に置く", () => {
    const routeInfo = createRouteResultViewModel(data, query.origin, query.destination);
    const { container } = render(
      <RouteSearchResults
        result={{ status: "success", query, routeInfo }}
        nearbyToilets={destinationNearbyToilets()}
      />,
    );

    const route = container.querySelector("ol");
    if (!(route instanceof HTMLElement)) {
      throw new Error("expected the route timeline");
    }
    const toiletSection = toiletSectionElement();
    const pdf = screen.getByRole("button", { name: "PDF" });
    expect(
      route.compareDocumentPosition(toiletSection) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      toiletSection.compareDocumentPosition(pdf) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});
