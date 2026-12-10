import { render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server.node";
import RouteResultActions from "../RouteResultActions";
import { createRouteResultViewModel } from "@/lib/transit/route-result-model";
import type { PostWithStats } from "@/types/discussion";

const mockPdf = jest.fn();
const mockCalendar = jest.fn();
jest.mock("@/components/features/RoutePdfExport", () => function Pdf(props: unknown) { mockPdf(props); return <button>PDF</button>; });
jest.mock("@/components/features/RouteCalendarExport", () => function Calendar(props: unknown) { mockCalendar(props); return <button>カレンダー</button>; });

const query = { origin: { lat: 35, lng: 139 }, destination: { lat: 36, lng: 140 }, time: "2026-07-18T09:30", isDeparture: true, prioritizeSpeed: false };
const routeInfo = createRouteResultViewModel({ journeys: [{ from: "始発", to: "終点", departure: "09:30", arrival: "10:00", duration: 30, transfers: 0, route: "路線" }], stops: [] }, query.origin, query.destination);

describe("経路結果の出力操作", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn();
  });

  it("経路と検索条件をシリアライズ可能なままPDFとカレンダーへ渡す", () => {
    render(<RouteResultActions routeInfo={routeInfo} query={query} />);

    expect(screen.getByRole("button", { name: "PDF" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "カレンダー" })).toBeInTheDocument();
    expect(mockPdf).toHaveBeenLastCalledWith(expect.objectContaining({ routes: routeInfo.routes, selectedDateTime: query.time, originLat: 35, destLng: 140, memoData: new Map() }));
    expect(mockPdf).toHaveBeenLastCalledWith(
      expect.objectContaining({
        originPlace: routeInfo.originPlace,
        destinationPlace: routeInfo.destinationPlace,
        originWalkMeters: routeInfo.originWalkMeters,
        destinationWalkMeters: routeInfo.destinationWalkMeters,
        originWalkHasSteps: routeInfo.originWalkHasSteps,
        destinationWalkHasSteps: routeInfo.destinationWalkHasSteps,
        originWalkHasSteepSlope: routeInfo.originWalkHasSteepSlope,
        destinationWalkHasSteepSlope: routeInfo.destinationWalkHasSteepSlope,
        walkPaths: {
          originToStop: routeInfo.originWalkPath,
          stopToDestination: routeInfo.destinationWalkPath,
        },
        type: routeInfo.type,
        transfers: routeInfo.transfers,
      }),
    );
    expect(mockCalendar).toHaveBeenLastCalledWith(expect.objectContaining({ routes: routeInfo.routes, selectedDateTime: query.time }));
    expect(JSON.parse(JSON.stringify({ routeInfo, query }))).toEqual({ routeInfo, query });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("メモの取得結果をPDFへ渡す", () => {
    const memos = new Map<string, PostWithStats>();
    memos.set("始発", { id: "memo" } as PostWithStats);

    render(<RouteResultActions routeInfo={routeInfo} query={query} memoData={memos} />);

    expect(mockPdf).toHaveBeenLastCalledWith(expect.objectContaining({ memoData: memos }));
  });

  it("サーバー描画でも出力操作をHTMLに含める", () => {
    const html = renderToStaticMarkup(<RouteResultActions routeInfo={routeInfo} query={query} />);

    expect(html).toContain("PDF");
    expect(html).toContain("カレンダー");
  });
});
