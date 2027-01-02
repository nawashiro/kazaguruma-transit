import { render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server.node";
import RoutesPage, { metadata as routesMetadata } from "../page";
import { searchRoutes } from "@/lib/transit/search-routes";
import { createRouteResultViewModel } from "@/lib/transit/route-result-model";
import { resolveRouteNearbyToilets } from "@/lib/location/nearby-toilets";

jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("@/lib/location/nearby-toilets", () => ({ resolveRouteNearbyToilets: jest.fn() }));
jest.mock("@/lib/transit/search-routes", () => ({ searchRoutes: jest.fn() }));
jest.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "192.0.2.1" }) }));
jest.mock("next/navigation", () => ({ redirect: jest.fn((href: string) => { throw new Error(`redirect:${href}`); }) }));
jest.mock("@/components/features/RouteResultActions", () => function Actions() { return <div data-testid="actions" />; });
const query = { origin: { lat: 35, lng: 139 }, destination: { lat: 36, lng: 140 }, time: "2026-07-18T09:30", isDeparture: true, prioritizeSpeed: false };
function success(name = "サーバー路線") {
  return { status: "success" as const, query, routeInfo: createRouteResultViewModel({ journeys: [{ from: "始発", to: "終点", departure: "09:30", arrival: "10:00", duration: 30, transfers: 0, route: name }], stops: [] }, query.origin, query.destination) };
}

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

function plainServerText(html: string): string {
  return html
    .replace(/<rt\b[^>]*>[\s\S]*?<\/rt>/gi, "")
    .replace(/<[^>]+>/g, "");
}

function deepestElementByBaseText(
  root: ParentNode,
  selector: string,
  text: string,
): Element {
  const elements = Array.from(root.querySelectorAll(selector)).filter(
    (element) => baseText(element).trim() === text,
  );
  const leaves = elements.filter(
    (element) =>
      !elements.some((other) => other !== element && element.contains(other)),
  );
  expect(leaves).toHaveLength(1);
  return leaves[0]!;
}

function successWithPlaces() {
  return {
    ...success(),
    routeInfo: {
      ...success().routeInfo,
      originPlace: { role: "origin" as const, label: "千代田区麹町1丁目3番" },
      destinationPlace: { role: "destination" as const, label: "千代田区役所", address: "千代田区九段南1丁目2番" },
    },
  };
}

describe("RoutesPage server HTML", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(searchRoutes).mockResolvedValue(success());
    jest.mocked(resolveRouteNearbyToilets).mockResolvedValue({ origin: [], byStopId: {}, destination: [] });
    global.fetch = jest.fn();
  });
  it("URLの重複値を保ってサーバー検索しHTMLに本文を含める", async () => {
    const element = await RoutesPage({ searchParams: Promise.resolve({ origin: ["invalid", "35,139"], time: query.time }) });
    const html = renderToStaticMarkup(element);
    expect(plainServerText(html)).toContain("サーバー路線");
    expect(plainServerText(html)).toContain("始発");
    expect(searchRoutes).toHaveBeenCalledTimes(1);
    expect(jest.mocked(searchRoutes).mock.calls[0][0].getAll("origin")).toEqual(["invalid", "35,139"]);
    expect(jest.mocked(searchRoutes).mock.calls[0][1].get("x-forwarded-for")).toBe("192.0.2.1");
    render(element);
    const nav = screen.getByRole("navigation", { name: "パンくずリスト" });
    const topLink = Array.from(nav.querySelectorAll("a")).find(
      (candidate) => candidate.getAttribute("href") === "/",
    );
    expect(topLink).toHaveAccessibleName("トップ");
    expect(baseText(nav.querySelector('[aria-current="page"]'))).toBe("経路検索結果");
    expect(nav).not.toHaveClass("ruby-text");
    for (const anchor of Array.from(nav.querySelectorAll("a"))) {
      expect(anchor).not.toHaveClass("inline-flex");
      expect(anchor).not.toHaveClass("flex-col");
    }
    expect(screen.queryByText("検索条件をリセット")).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });
  it("リクエストごとに異なる結果を描画する", async () => {
    const first = plainServerText(renderToStaticMarkup(await RoutesPage({ searchParams: Promise.resolve({ time: "first" }) })));
    jest.mocked(searchRoutes).mockResolvedValue(success("別の路線"));
    const second = plainServerText(renderToStaticMarkup(await RoutesPage({ searchParams: Promise.resolve({ time: "second" }) })));
    expect(first).not.toContain("別の路線");
    expect(second).toContain("別の路線");
    expect(second).not.toContain("サーバー路線");
  });
  it("条件不正・検索失敗はサーバーのエラーと戻るリンクを表示する", async () => {
    jest.mocked(searchRoutes).mockResolvedValue({ status: "error", message: "検索条件が正しくありません" });
    render(await RoutesPage({ searchParams: Promise.resolve({}) }));
    expect(baseText(screen.getByRole("alert"))).toContain("検索条件");
    expect(screen.getByRole("navigation", { name: "パンくずリスト" })).toBeInTheDocument();
  });
  it("経路なしもHTML表示し出力操作は付けない", async () => {
    jest.mocked(searchRoutes).mockResolvedValue({ status: "success", query, routeInfo: createRouteResultViewModel(undefined, query.origin, query.destination) });
    render(await RoutesPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByRole("heading", { level: 2, name: "ルートが見つかりません" })).toBeInTheDocument();
    expect(screen.queryByTestId("actions")).toBeNull();
  });
  it("地点行の住所をサーバーHTMLに含め、役割の語は画面の文字にしない", async () => {
    jest.mocked(searchRoutes).mockResolvedValue(successWithPlaces());

    const html = renderToStaticMarkup(
      await RoutesPage({ searchParams: Promise.resolve({}) }),
    );

    const text = plainServerText(html);
    expect(text).toContain("千代田区麹町1丁目3番");
    expect(text).toContain("千代田区九段南1丁目2番");
    expect(html).toContain('class="sr-only"');
    expect(html).toContain("出発地 ");
  });
  it("地点索引から得た目的地の名前も住所もルビ対象にしない", async () => {
    const base = success();
    jest.mocked(searchRoutes).mockResolvedValue({
      ...base,
      routeInfo: {
        ...base.routeInfo,
        destinationPlace: {
          role: "destination",
          label: "神田警察署",
          address: "千代田区神田錦町三丁目10番",
          labelFromLocationIndex: true,
        },
      },
    });

    render(await RoutesPage({ searchParams: Promise.resolve({}) }));

    const label = deepestElementByBaseText(document, "span", "神田警察署");
    const address = deepestElementByBaseText(
      document,
      "span",
      "千代田区神田錦町三丁目10番",
    );

    expect(label.querySelector("ruby")).toBeNull();
    expect(address.querySelector("ruby")).toBeNull();
  });
  it("施設情報の見出しは、OSM要素の名前をルビ対象にせず、施設データの施設名をルビ対象にする", async () => {
    const base = success();
    jest.mocked(searchRoutes).mockResolvedValue({
      ...base,
      osmElement: { type: "node", id: 1420792406 },
      osmDestination: { name: "神田警察署" },
    });

    const osm = render(await RoutesPage({ searchParams: Promise.resolve({}) }));

    expect(
      screen.getByRole("heading", { level: 2, name: "神田警察署" }).querySelector(
        "ruby",
      ),
    ).toBeNull();
    osm.unmount();

    jest.mocked(searchRoutes).mockResolvedValue({
      ...base,
      facility: {
        id: "urn:uuid:00000000-0000-4000-8000-000000000001",
        name: "千代田区役所",
        lat: 35.694,
        lng: 139.753,
        relatedPages: [],
        osmElement: { type: "node", id: 1 },
        wheelchair: "yes",
      },
    });

    render(await RoutesPage({ searchParams: Promise.resolve({}) }));

    expect(
      screen.getByRole("heading", { level: 2, name: "千代田区役所" }).querySelector(
        "ruby",
      ),
    ).not.toBeNull();
  });
  it("施設IDの目的地は経路の下に施設情報としてHTMLへ含める", async () => {
    jest.mocked(searchRoutes).mockResolvedValue({
      ...success(),
      facility: {
        id: "urn:uuid:00000000-0000-4000-8000-000000000001",
        name: "千代田区役所",
        lat: 35.694,
        lng: 139.753,
        relatedPages: [],
        osmElement: { type: "node", id: 1 },
        wheelchair: "yes",
      },
    });

    const html = renderToStaticMarkup(
      await RoutesPage({ searchParams: Promise.resolve({}) }),
    );

    const text = plainServerText(html);
    expect(text).toContain("千代田区役所");
    expect(text).toContain("車いす情報");
    expect(text.indexOf("車いす情報")).toBeGreaterThan(text.indexOf("始発"));
  });
  it("制限時はredirectを検索エラーとして捕捉しない", async () => {
    jest.mocked(searchRoutes).mockResolvedValue({ status: "limited" });
    await expect(RoutesPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("redirect:/rate-limit?source=routes");
  });
});

describe("経路検索結果のmetadata", () => {
  it("検索結果に出さない", () => {
    expect(routesMetadata.robots).toEqual({ index: false });
  });
});

describe("RoutesPageの近隣トイレ", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn();
  });

  it("経路結果のバス停と目的地のトイレを解決してページへ渡す", async () => {
    const initial = success();
    const base = {
      ...initial,
      routeInfo: {
        ...initial.routeInfo,
        originStop: {
          ...initial.routeInfo.originStop,
          stopId: "origin-stop",
          stop_lat: 35,
          stop_lon: 139,
        },
        destinationStop: {
          ...initial.routeInfo.destinationStop,
          stopId: "destination-stop",
          stop_lat: 36,
          stop_lon: 140,
        },
      },
    };
    jest.mocked(searchRoutes).mockResolvedValue(base);
    jest.mocked(resolveRouteNearbyToilets).mockResolvedValue({
      origin: [
        {
          element: { type: "node", id: 2 },
          lat: 35,
          lng: 139,
          name: "出発地のトイレ",
          distanceMeters: 60,
          wheelchair: "yes",
          accessCustomers: false,
          fee: false,
          hasSteps: false,
          hasSteepSlope: false,
        },
      ],
      byStopId: {
        "origin-stop": [
          {
            element: { type: "node", id: 1 },
            lat: 35.69,
            lng: 139.75,
            name: "バス停のトイレ",
            distanceMeters: 120,
            wheelchair: "yes",
            accessCustomers: false,
            fee: false,
            hasSteps: false,
            hasSteepSlope: false,
          },
        ],
      },
      destination: [],
    });

    const element = await RoutesPage({ searchParams: Promise.resolve({}) });
    const html = renderToStaticMarkup(element);

    expect(resolveRouteNearbyToilets).toHaveBeenCalledWith(
      base.routeInfo,
      base.query.origin,
      base.query.destination,
      {},
    );
    expect(plainServerText(html)).toContain("60m");
    expect(plainServerText(html)).toContain("120m");
    expect(plainServerText(html)).toContain("出発地のトイレ");
    expect(plainServerText(html)).toContain("バス停のトイレ");
    expect(html).toContain("https://www.openstreetmap.org/node/2");
    expect(html).toContain("https://www.openstreetmap.org/node/1");
  });

  it("経路がないときはトイレを解決しない", async () => {
    jest.mocked(searchRoutes).mockResolvedValue({
      status: "success",
      query,
      routeInfo: createRouteResultViewModel(undefined, query.origin, query.destination),
    });

    await RoutesPage({ searchParams: Promise.resolve({}) });

    expect(resolveRouteNearbyToilets).not.toHaveBeenCalled();
  });

  it("トイレを解決できない状態でも経路本文を表示する", async () => {
    const base = success();
    jest.mocked(searchRoutes).mockResolvedValue(base);
    jest.mocked(resolveRouteNearbyToilets).mockResolvedValue({
      origin: [],
      byStopId: {},
      destination: [],
    });

    const element = await RoutesPage({ searchParams: Promise.resolve({}) });
    const html = renderToStaticMarkup(element);

    expect(plainServerText(html)).toContain("サーバー路線");
    expect(plainServerText(html)).not.toContain("近くのトイレ");
  });

  it.each([
    ["施設", { destinationPlace: { role: "destination" as const, label: "施設へ行く" }, facility: { id: "urn:uuid:00000000-0000-4000-8000-000000000003", name: "施設の目的地", lat: 36, lng: 140, relatedPages: [], osmElement: { type: "node" as const, id: 3 }, wheelchair: "yes" as const } }],
    ["OSM要素", { destinationPlace: { role: "destination" as const, label: "OSMへ行く" }, osmDestination: { name: "OSMの目的地" }, osmElement: { type: "node" as const, id: 4 } }],
    ["座標", { destinationPlace: { role: "destination" as const, label: "座標へ行く" } }],
  ])("目的地が%sでもトイレを表示し、目的地名と時刻を残す", async (_type, extra) => {
    const initial = success();
    const base = {
      ...initial,
      ...extra,
      routeInfo: {
        ...initial.routeInfo,
        ...(extra.destinationPlace === undefined ? {} : { destinationPlace: extra.destinationPlace }),
        originStop: {
          ...initial.routeInfo.originStop,
          stopId: "origin-stop",
          stop_lat: 35,
          stop_lon: 139,
        },
        destinationStop: {
          ...initial.routeInfo.destinationStop,
          stopId: "destination-stop",
          stop_lat: 36,
          stop_lon: 140,
        },
      },
    };
    jest.mocked(searchRoutes).mockResolvedValue(base);
    jest.mocked(resolveRouteNearbyToilets).mockResolvedValue({
      origin: [],
      byStopId: {},
      destination: [
        {
          element: { type: "node", id: 9 },
          lat: 36,
          lng: 140,
          name: "目的地のトイレ",
          distanceMeters: 200,
          wheelchair: "yes",
          accessCustomers: false,
          fee: false,
          hasSteps: false,
          hasSteepSlope: false,
        },
      ],
    });

    const element = await RoutesPage({ searchParams: Promise.resolve({}) });
    const text = plainServerText(renderToStaticMarkup(element));

    if (_type === "施設") {
      expect(resolveRouteNearbyToilets).toHaveBeenCalledWith(
        expect.objectContaining({ destinationStop: expect.objectContaining({ stopId: "destination-stop" }) }),
        base.query.origin,
        base.query.destination,
        { placeElement: { type: "node", id: 3 } },
      );
    } else if (_type === "OSM要素") {
      expect(resolveRouteNearbyToilets).toHaveBeenCalledWith(
        expect.objectContaining({ destinationStop: expect.objectContaining({ stopId: "destination-stop" }) }),
        base.query.origin,
        base.query.destination,
        { placeElement: { type: "node", id: 4 } },
      );
    } else {
      expect(resolveRouteNearbyToilets).toHaveBeenCalledWith(
        expect.objectContaining({ destinationStop: expect.objectContaining({ stopId: "destination-stop" }) }),
        base.query.origin,
        base.query.destination,
        {},
      );
    }
    expect(text).toContain("200m");
    expect(text).toContain("目的地のトイレ");
    expect(renderToStaticMarkup(element)).toContain(
      "https://www.openstreetmap.org/node/9",
    );
    expect(text).toContain("10時0分");
    expect(text).toContain(
      _type === "施設" ? "施設へ行く" : _type === "OSM要素" ? "OSMへ行く" : "座標へ行く",
    );
  });
});
