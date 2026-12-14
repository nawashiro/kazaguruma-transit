import { render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server.node";
import RoutesPage from "../page";
import { searchRoutes } from "@/lib/transit/search-routes";
import { createRouteResultViewModel } from "@/lib/transit/route-result-model";

jest.mock("@/lib/transit/search-routes", () => ({ searchRoutes: jest.fn() }));
jest.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "192.0.2.1" }) }));
jest.mock("next/navigation", () => ({ redirect: jest.fn((href: string) => { throw new Error(`redirect:${href}`); }) }));
jest.mock("@/components/features/RouteResultActions", () => function Actions() { return <div data-testid="actions" />; });
const query = { origin: { lat: 35, lng: 139 }, destination: { lat: 36, lng: 140 }, time: "2026-07-18T09:30", isDeparture: true, prioritizeSpeed: false };
function success(name = "サーバー路線") {
  return { status: "success" as const, query, routeInfo: createRouteResultViewModel({ journeys: [{ from: "始発", to: "終点", departure: "09:30", arrival: "10:00", duration: 30, transfers: 0, route: name }], stops: [] }, query.origin, query.destination) };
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
  beforeEach(() => { jest.clearAllMocks(); jest.mocked(searchRoutes).mockResolvedValue(success()); global.fetch = jest.fn(); });
  it("URLの重複値を保ってサーバー検索しHTMLに本文を含める", async () => {
    const element = await RoutesPage({ searchParams: Promise.resolve({ origin: ["invalid", "35,139"], time: query.time }) });
    const html = renderToStaticMarkup(element);
    expect(html).toContain("サーバー路線");
    expect(html).toContain("始発");
    expect(searchRoutes).toHaveBeenCalledTimes(1);
    expect(jest.mocked(searchRoutes).mock.calls[0][0].getAll("origin")).toEqual(["invalid", "35,139"]);
    expect(jest.mocked(searchRoutes).mock.calls[0][1].get("x-forwarded-for")).toBe("192.0.2.1");
    render(element);
    const nav = screen.getByRole("navigation", { name: "パンくずリスト" });
    const topLink = Array.from(nav.querySelectorAll("a")).find(
      (candidate) => candidate.getAttribute("href") === "/",
    );
    expect(topLink).toHaveAccessibleName("トップ");
    expect(nav.querySelector('[aria-current="page"]')).toHaveTextContent("経路検索結果");
    expect(nav).not.toHaveClass("ruby-text");
    for (const anchor of Array.from(nav.querySelectorAll("a"))) {
      expect(anchor).not.toHaveClass("inline-flex");
      expect(anchor).not.toHaveClass("flex-col");
    }
    expect(screen.queryByText("検索条件をリセット")).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });
  it("リクエストごとに異なる結果を描画する", async () => {
    const first = renderToStaticMarkup(await RoutesPage({ searchParams: Promise.resolve({ time: "first" }) }));
    jest.mocked(searchRoutes).mockResolvedValue(success("別の路線"));
    const second = renderToStaticMarkup(await RoutesPage({ searchParams: Promise.resolve({ time: "second" }) }));
    expect(first).not.toContain("別の路線");
    expect(second).toContain("別の路線");
    expect(second).not.toContain("サーバー路線");
  });
  it("条件不正・検索失敗はサーバーのエラーと戻るリンクを表示する", async () => {
    jest.mocked(searchRoutes).mockResolvedValue({ status: "error", message: "検索条件が正しくありません" });
    render(await RoutesPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByRole("alert")).toHaveTextContent("検索条件");
    expect(screen.getByRole("navigation", { name: "パンくずリスト" })).toBeInTheDocument();
  });
  it("経路なしもHTML表示し出力操作は付けない", async () => {
    jest.mocked(searchRoutes).mockResolvedValue({ status: "success", query, routeInfo: createRouteResultViewModel(undefined, query.origin, query.destination) });
    render(await RoutesPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByText("ルートが見つかりません")).toBeInTheDocument();
    expect(screen.queryByTestId("actions")).toBeNull();
  });
  it("地点行の住所をサーバーHTMLに含め、役割の語は画面の文字にしない", async () => {
    jest.mocked(searchRoutes).mockResolvedValue(successWithPlaces());

    const html = renderToStaticMarkup(
      await RoutesPage({ searchParams: Promise.resolve({}) }),
    );

    expect(html).toContain("千代田区麹町1丁目3番");
    expect(html).toContain("千代田区九段南1丁目2番");
    expect(html).toContain('class="sr-only"');
    expect(html).toContain("出発地 ");
  });
  it("地点索引から得た目的地の名前をルビ対象にせず、住所にはルビを付ける", async () => {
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

    expect(screen.getByText("神田警察署")).not.toHaveClass("ruby-text");
    expect(screen.getByText(/千代田区神田錦町三丁目10番/u)).toHaveClass(
      "ruby-text",
    );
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
      screen.getByRole("heading", { level: 2, name: "神田警察署" }),
    ).not.toHaveClass("ruby-text");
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
      screen.getByRole("heading", { level: 2, name: "千代田区役所" }),
    ).toHaveClass("ruby-text");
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

    expect(html).toContain("千代田区役所");
    expect(html).toContain("車いす情報");
    expect(html.indexOf("車いす情報")).toBeGreaterThan(html.indexOf("始発"));
  });
  it("制限時はredirectを検索エラーとして捕捉しない", async () => {
    jest.mocked(searchRoutes).mockResolvedValue({ status: "limited" });
    await expect(RoutesPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("redirect:/rate-limit?source=routes");
  });
});
