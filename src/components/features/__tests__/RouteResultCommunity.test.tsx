import { render, screen, waitFor } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server.node";
import RouteResultCommunity from "../RouteResultCommunity";
import { BusStopMemo, BusStopDiscussion, getBusStopMemoData } from "@/components/discussion";
import { isDiscussionsEnabled } from "@/lib/config/discussion-config";
import { createRouteResultViewModel } from "@/lib/transit/route-result-model";
import type { PostWithStats } from "@/types/discussion";
function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}


const mockPdf = jest.fn();
jest.mock("../RoutePdfExport", () => function Pdf(props: unknown) { mockPdf(props); return <button>PDF</button>; });
jest.mock("../RouteCalendarExport", () => function Calendar() { return <button>カレンダー</button>; });
jest.mock("@/components/discussion", () => ({
  getBusStopMemoData: jest.fn(),
  BusStopMemo: jest.fn(() => <div>メモ</div>),
  BusStopDiscussion: jest.fn(() => <div>掲示板</div>),
}));
jest.mock("@/lib/config/discussion-config", () => ({ isDiscussionsEnabled: jest.fn() }));

const query = { origin: { lat: 35, lng: 139 }, destination: { lat: 36, lng: 140 }, time: "2026-07-18T09:30", isDeparture: true, prioritizeSpeed: false };
const routeInfo = createRouteResultViewModel({ journeys: [{ from: "始発", to: "終点", departure: "09:30", arrival: "10:00", duration: 30, transfers: 0, route: "路線" }], stops: [] }, query.origin, query.destination);

describe("経路直下のメモと出力の並び", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(BusStopMemo).mockImplementation(() => <div>メモ</div>);
    jest.mocked(BusStopDiscussion).mockImplementation(() => <div>掲示板</div>);
    jest.mocked(isDiscussionsEnabled).mockReturnValue(true);
    jest.mocked(getBusStopMemoData).mockReturnValue(new Promise(() => undefined));
    global.fetch = jest.fn();
  });

  it("メモ、施設情報、トイレ、出力操作、掲示板の順に並べる", async () => {
    render(
      <RouteResultCommunity routeInfo={routeInfo} query={query}>
        <section aria-label="施設情報">施設情報</section>
        <section aria-label="トイレの節">トイレ</section>
      </RouteResultCommunity>,
    );

    const memo = await screen.findByText("メモ");
    const facility = screen.getByText("施設情報");
    const toilet = screen.getByText("トイレ");
    const pdf = screen.getByRole("button", { name: "PDF" });
    const board = screen.getByText("掲示板");

    expect(memo.compareDocumentPosition(facility) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(facility.compareDocumentPosition(toilet) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(toilet.compareDocumentPosition(pdf) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(pdf.compareDocumentPosition(board) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("Nostrが保留中でも出力操作は利用できる", async () => {
    render(<RouteResultCommunity routeInfo={routeInfo} query={query} />);

    expect(screen.getByRole("button", { name: "PDF" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "カレンダー" })).toBeInTheDocument();
    expect(mockPdf).toHaveBeenLastCalledWith(expect.objectContaining({ routes: routeInfo.routes, selectedDateTime: query.time }));
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("取得したメモをPDFへ渡す", async () => {
    const memos = new Map<string, PostWithStats>();
    memos.set("始発", { id: "memo" } as PostWithStats);
    jest.mocked(getBusStopMemoData).mockResolvedValue(memos);

    render(<RouteResultCommunity routeInfo={routeInfo} query={query} />);

    await waitFor(() => expect(mockPdf).toHaveBeenLastCalledWith(expect.objectContaining({ memoData: memos })));
    expect(getBusStopMemoData).toHaveBeenCalledWith(["始発", "終点"]);
  });

  it("メモの取得失敗を経路本文と出力操作から隔離する", async () => {
    jest.mocked(getBusStopMemoData).mockRejectedValue(new Error("Nostr"));

    render(
      <RouteResultCommunity routeInfo={routeInfo} query={query}>
        <p>経路本文</p>
      </RouteResultCommunity>,
    );

    await waitFor(() => expect(getBusStopMemoData).toHaveBeenCalledTimes(1));
    expect(screen.getByText("経路本文")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "PDF" })).toBeInTheDocument();
  });

  it.each([BusStopMemo, BusStopDiscussion])("Nostr子要素の描画失敗を経路本文と出力操作から隔離する", async (component) => {
    jest.mocked(component).mockImplementation(() => { throw new Error("Nostr render"); });

    render(
      <RouteResultCommunity routeInfo={routeInfo} query={query}>
        <p>経路本文</p>
      </RouteResultCommunity>,
    );

    const status = await screen.findByRole("status");
    expect(baseText(status)).toContain("表示できません");
    expect(status.querySelector("ruby")).not.toBeNull();
    expect(screen.getByText("経路本文")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "PDF" })).toBeInTheDocument();
  });

  it("同期初期化の失敗でも出力を保持する", async () => {
    jest.mocked(getBusStopMemoData).mockImplementation(() => { throw new Error("Nostr init"); });

    render(<RouteResultCommunity routeInfo={routeInfo} query={query} />);

    await waitFor(() => expect(getBusStopMemoData).toHaveBeenCalled());
    expect(screen.getByRole("button", { name: "PDF" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "カレンダー" })).toBeInTheDocument();
  });

  it("サーバー描画ではNostr子要素を初期化も描画もしない", () => {
    jest.mocked(BusStopMemo).mockImplementation(() => { throw new Error("SSR Nostr"); });
    jest.mocked(BusStopDiscussion).mockImplementation(() => { throw new Error("SSR Nostr"); });

    const html = renderToStaticMarkup(
      <><p>経路本文</p><RouteResultCommunity routeInfo={routeInfo} query={query} /></>,
    );

    expect(html).toContain("経路本文");
    expect(html).toContain("PDF");
    expect(html).toContain("カレンダー");
    expect(BusStopMemo).not.toHaveBeenCalled();
    expect(BusStopDiscussion).not.toHaveBeenCalled();
    expect(getBusStopMemoData).not.toHaveBeenCalled();
  });

  it("掲示板無効ならNostrを開始せず出力だけ表示する", () => {
    jest.mocked(isDiscussionsEnabled).mockReturnValue(false);

    render(<RouteResultCommunity routeInfo={routeInfo} query={query} />);

    expect(getBusStopMemoData).not.toHaveBeenCalled();
    expect(screen.queryByText("メモ")).toBeNull();
    expect(screen.queryByText("掲示板")).toBeNull();
    expect(BusStopMemo).not.toHaveBeenCalled();
    expect(BusStopDiscussion).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "PDF" })).toBeInTheDocument();
  });
});
