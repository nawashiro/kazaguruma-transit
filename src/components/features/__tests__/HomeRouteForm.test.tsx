import { fireEvent, render, screen, within } from "@testing-library/react";
import HomeRouteForm from "../HomeRouteForm";
import { markSearchStart, track } from "@/lib/analytics/tracking";
import type { Location } from "@/types/core";
function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}


jest.mock("@/lib/analytics/tracking", () => ({ track: jest.fn(), markSearchStart: jest.fn() }));
jest.mock("../DestinationSelector", () => function DestinationSelector({
  onDestinationSelected,
  selectedLocation,
}: {
  onDestinationSelected: (location: Location) => void;
  selectedLocation?: Location | null;
}) {
  return (
    <>
      {selectedLocation && (
        <p
          data-testid="selected-destination"
          data-walk-meters={selectedLocation.walkMeters ?? ""}
          data-facility-id={selectedLocation.facilityId ?? ""}
        >
          {selectedLocation.address}
        </p>
      )}
      <button type="button" onClick={() => onDestinationSelected({ lat: 35.69, lng: 139.75, address: "目的地" })}>
        目的地を選ぶ
      </button>
      <button
        type="button"
        onClick={() =>
          onDestinationSelected({
            lat: 35.694,
            lng: 139.753,
            address: "一覧の施設",
            facilityId: "urn:uuid:00000000-0000-4000-8000-000000000001",
          })
        }
      >
        一覧から選ぶ
      </button>
      <button
        type="button"
        onClick={() =>
          onDestinationSelected({
            lat: 35.7,
            lng: 139.77,
            address: "神田神社",
            osmElement: { type: "node", id: 3851695361 },
            wheelchair: "yes",
          })
        }
      >
        要素のある候補を選ぶ
      </button>
    </>
  );
});
jest.mock("../OriginSelector", () => function OriginSelector({
  onOriginSelected,
}: {
  onOriginSelected: (location: Location) => void;
}) {
  return (
    <>
      <button type="button" onClick={() => onOriginSelected({ lat: 35.69, lng: 139.76, address: "出発地" })}>
        出発地を選ぶ
      </button>
      <button type="button" onClick={() => onOriginSelected({ lat: 35.68, lng: 139.77, address: "GPS出発地" })}>
        GPSの出発地を選ぶ
      </button>
      <button
        type="button"
        onClick={() =>
          onOriginSelected({
            lat: 35.6865,
            lng: 139.7589,
            address: "遠い出発地",
            walkMeters: 939,
          })
        }
      >
        遠い出発地を選ぶ
      </button>
      <button
        type="button"
        onClick={() => onOriginSelected({ lat: 35.66, lng: 139.7, address: "" })}
      >
        範囲外の出発地を選ぶ
      </button>
      <button
        type="button"
        onClick={() =>
          onOriginSelected({
            lat: 35.694,
            lng: 139.753,
            address: "近い出発地",
            walkMeters: 320,
          })
        }
      >
        近い出発地を選ぶ
      </button>
      <button
        type="button"
        onClick={() =>
          onOriginSelected({
            lat: 35.6826,
            lng: 139.7424,
            address: "隼町",
            osmElement: { type: "node", id: 1420770185 },
          })
        }
      >
        要素のある出発地を選ぶ
      </button>
    </>
  );
});

const trackMock = track as jest.Mock;
const markSearchStartMock = markSearchStart as jest.Mock;
const FACILITY_ID = "urn:uuid:00000000-0000-4000-8000-000000000001";

function searchForm() {
  return screen.getByRole("button", { name: "経路を検索" }).closest("form")!;
}

const DESTINATION_PARAMS = [
  "destination",
  "destination_osm_type",
  "destination_osm_id",
  destinationParam(),
];
const ORIGIN_PARAMS = ["origin", "origin_osm_type", "origin_osm_id"];

function submittedParameters(): Record<string, string> {
  const values = Object.fromEntries(new FormData(searchForm())) as Record<
    string,
    string
  >;
  delete values.time;
  delete values.isDeparture;
  delete values.prioritizeSpeed;
  return values;
}

function pickParams(names: string[]): Record<string, string> {
  return Object.fromEntries(
    Object.entries(submittedParameters()).filter(([name]) =>
      names.includes(name),
    ),
  );
}

function submittedDestination(): Record<string, string> {
  return pickParams(DESTINATION_PARAMS);
}

function submittedOrigin(): Record<string, string> {
  return pickParams(ORIGIN_PARAMS);
}

describe("HomeRouteForm", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.history.replaceState({}, "", "/");
  });

  it("注意書きを検索フォームの直後にカードで表示し、先頭に運行情報の案内を置く", () => {
    render(<HomeRouteForm routeDestinations={[]} />);

    const form = searchForm();
    const notice = screen.getByTestId("site-notice");
    expect(form.nextElementSibling).toBe(notice);
    expect(notice).toHaveClass("card", "card-border");
    const paragraphs = within(notice).getAllByRole("paragraph");
    expect(paragraphs).toHaveLength(5);
    expect(within(notice).getAllByRole("link")).toHaveLength(3);

    const operationLink = screen.getByRole("link", {
      name: "最新の運行情報はこちら【千代田区公式】",
    });
    expect(paragraphs[0]).toContainElement(operationLink);
    for (const line of paragraphs.slice(1)) {
      expect(
        operationLink.compareDocumentPosition(line) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
  });

  it("優先条件を4番目の段として見出し、現行の2択を保つ", () => {
    render(<HomeRouteForm routeDestinations={[]} />);

    const group = screen.getByRole("group", { name: "4 優先条件" });
    const legend = group.querySelector("legend");
    const badge = legend?.querySelector(".badge");
    expect(baseText(legend)).toBe("4 優先条件");
    expect(badge).toHaveClass("badge", "badge-primary", "badge-md", "text-base");
    expect(baseText(badge ?? null)).toBe("4");
    const radios = within(group).getAllByRole("radio");
    expect(radios).toHaveLength(2);
    expect(radios.map((radio) => radio.getAttribute("value"))).toEqual([
      "false",
      "true",
    ]);
  });

  it("運賃をひと乗り100円で示し、公式案内を千代田区の料金ページへ開く", () => {
    render(<HomeRouteForm routeDestinations={[]} />);

    const fare = screen.getByTestId("fare-summary");
    expect(baseText(fare)).toContain("ひと乗り100円");
    const link = within(fare).getByRole("link", { name: "公式案内" });
    expect(link).toHaveAttribute(
      "href",
      "https://www.city.chiyoda.lg.jp/koho/kenko/koresha/gaishutsu/shin-kazaguruma/ryokin.html",
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
    expect(link.getAttribute("rel")).toContain("noreferrer");
    const body = fare.querySelector(".card-body");
    expect(body).toHaveClass("gap-3");
    expect(body).not.toHaveClass("justify-between");
    expect(fare.querySelector("p")).toHaveClass("grow-0");
  });

  it("最新の運行情報の案内を公式バスロケーションシステムへのリンクで表示する", () => {
    const { container } = render(<HomeRouteForm routeDestinations={[]} />);

    const link = screen.getByRole("link", {
      name: "最新の運行情報はこちら【千代田区公式】",
    });
    expect(link).toHaveAttribute(
      "href",
      "https://kazaguruma.bus-go.com/sp/sp-busgo.php",
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");

    expect(screen.queryByText("千代田区公式LINE")).not.toBeInTheDocument();
    expect(container.querySelector('a[href^="https://lin.ee/"]')).toBeNull();
  });

  it("両方の地点が未確定なら validation_failed を送り、送信を止める", () => {
    render(<HomeRouteForm routeDestinations={[]} />);

    const notCanceled = fireEvent.submit(searchForm());

    expect(notCanceled).toBe(false);
    expect(trackMock).toHaveBeenCalledWith("validation_failed", { missing: "both" });
    expect(markSearchStartMock).not.toHaveBeenCalled();
  });

  it("出発地だけ未確定なら missing=origin を送る", () => {
    render(<HomeRouteForm routeDestinations={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "目的地を選ぶ" }));

    fireEvent.submit(searchForm());

    expect(trackMock).toHaveBeenCalledWith("validation_failed", { missing: "origin" });
  });

  it("両方の地点が確定していれば開始時刻を保存する", () => {
    render(<HomeRouteForm routeDestinations={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "目的地を選ぶ" }));
    fireEvent.click(screen.getByRole("button", { name: "出発地を選ぶ" }));

    fireEvent.submit(searchForm());

    expect(trackMock).not.toHaveBeenCalledWith("validation_failed", expect.anything());
    expect(markSearchStartMock).toHaveBeenCalledTimes(1);
  });

  it("施設詳細から渡された目的地の徒歩距離を確定済みの表示へ渡す", () => {
    window.history.replaceState(
      {},
      "",
      `/?destination=${encodeURIComponent(
        JSON.stringify({
          lat: 35.6865,
          lng: 139.7589,
          address: "皇居三の丸尚蔵館",
          walkMeters: 963,
        }),
      )}`,
    );
    render(<HomeRouteForm routeDestinations={[]} />);

    const confirmed = screen.getByTestId("selected-destination");
    expect(confirmed).toHaveTextContent("皇居三の丸尚蔵館");
    expect(confirmed).toHaveAttribute("data-walk-meters", "963");
    expect(screen.getByRole("button", { name: "経路を検索" })).toBeDisabled();
  });

  it("徒歩距離のない目的地でも確定済みとして扱う", () => {
    window.history.replaceState(
      {},
      "",
      `/?destination=${encodeURIComponent(
        JSON.stringify({ lat: 35.694, lng: 139.753, address: "千代田区役所" }),
      )}`,
    );
    render(<HomeRouteForm routeDestinations={[]} />);

    const confirmed = screen.getByTestId("selected-destination");
    expect(confirmed).toHaveTextContent("千代田区役所");
    expect(confirmed).toHaveAttribute("data-walk-meters", "");
  });

  it("施設IDを受け取った目的地を確定済みとして表示する", () => {
    render(
      <HomeRouteForm
        routeDestinations={[]}
        initialDestination={{
          lat: 35.6865,
          lng: 139.7589,
          address: "皇居三の丸尚蔵館",
          walkMeters: 963,
          facilityId: FACILITY_ID,
        }}
      />,
    );

    const confirmed = screen.getByTestId("selected-destination");
    expect(confirmed).toHaveTextContent("皇居三の丸尚蔵館");
    expect(confirmed).toHaveAttribute("data-walk-meters", "963");
    expect(confirmed).toHaveAttribute("data-facility-id", FACILITY_ID);
    expect(submittedDestination()).toEqual({ [destinationParam()]: FACILITY_ID });
    expect(submittedDestination()).not.toHaveProperty("destination");
  });

  it("施設一覧から選んだ目的地は施設IDだけを送る", () => {
    render(<HomeRouteForm routeDestinations={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "一覧から選ぶ" }));
    fireEvent.click(screen.getByRole("button", { name: "出発地を選ぶ" }));

    expect(submittedOrigin()).toEqual({ origin: "35.69,139.76" });
    expect(submittedDestination()).toEqual({
      [destinationParam()]: FACILITY_ID,
    });
    expect(submittedDestination()).not.toHaveProperty("destination");
  });

  it("入力サジェストから選んだ目的地は座標だけを送る", () => {
    render(<HomeRouteForm routeDestinations={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "目的地を選ぶ" }));
    fireEvent.click(screen.getByRole("button", { name: "出発地を選ぶ" }));

    expect(submittedOrigin()).toEqual({ origin: "35.69,139.76" });
    expect(submittedDestination()).toEqual({
      destination: "35.69,139.75",
    });
    expect(submittedDestination()).not.toHaveProperty(destinationParam());
  });

  it("要素を持つ候補はOSM要素だけを送る", () => {
    render(<HomeRouteForm routeDestinations={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "要素のある候補を選ぶ" }));
    fireEvent.click(screen.getByRole("button", { name: "出発地を選ぶ" }));

    expect(submittedOrigin()).toEqual({ origin: "35.69,139.76" });
    expect(submittedDestination()).toEqual({
      destination_osm_type: "node",
      destination_osm_id: "3851695361",
    });
    expect(submittedDestination()).not.toHaveProperty("destination");
    expect(submittedDestination()).not.toHaveProperty(destinationParam());
  });

  it("施設IDの目的地から要素の候補へ選び直すと施設IDを残さない", () => {
    render(<HomeRouteForm routeDestinations={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "一覧から選ぶ" }));
    fireEvent.click(screen.getByRole("button", { name: "要素のある候補を選ぶ" }));
    fireEvent.click(screen.getByRole("button", { name: "出発地を選ぶ" }));

    expect(submittedOrigin()).toEqual({ origin: "35.69,139.76" });
    expect(submittedDestination()).toEqual({
      destination_osm_type: "node",
      destination_osm_id: "3851695361",
    });
    expect(submittedDestination()).not.toHaveProperty(destinationParam());
  });

  it("目的地を選び直すと以前の施設IDを残さない", () => {
    render(<HomeRouteForm routeDestinations={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "一覧から選ぶ" }));
    expect(submittedDestination()).toHaveProperty(destinationParam(), FACILITY_ID);

    fireEvent.click(screen.getByRole("button", { name: "一覧から選ぶ" }));
    fireEvent.click(screen.getByRole("button", { name: "目的地を選ぶ" }));

    expect(submittedDestination()).toEqual({ destination: "35.69,139.75" });
    expect(submittedDestination()).not.toHaveProperty(destinationParam());
  });

  it("要素を持つ出発地はOSM要素だけを送る", () => {
    render(<HomeRouteForm routeDestinations={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "要素のある出発地を選ぶ" }));
    fireEvent.click(screen.getByRole("button", { name: "目的地を選ぶ" }));

    expect(submittedOrigin()).toEqual({
      origin_osm_type: "node",
      origin_osm_id: "1420770185",
    });
    expect(submittedOrigin()).not.toHaveProperty("origin");
    expect(submittedDestination()).toEqual({ destination: "35.69,139.75" });
  });

  it("要素を持たない出発地とGPSの出発地は座標だけを送る", () => {
    render(<HomeRouteForm routeDestinations={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "出発地を選ぶ" }));

    expect(submittedOrigin()).toEqual({ origin: "35.69,139.76" });

    fireEvent.click(screen.getByRole("button", { name: "GPSの出発地を選ぶ" }));

    expect(submittedOrigin()).toEqual({ origin: "35.68,139.77" });
    expect(submittedOrigin()).not.toHaveProperty("origin_osm_type");
    expect(submittedOrigin()).not.toHaveProperty("origin_osm_id");
  });

  it("出発地を選び直すと以前の指定を残さない", () => {
    render(<HomeRouteForm routeDestinations={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "要素のある出発地を選ぶ" }));
    expect(submittedOrigin()).toEqual({
      origin_osm_type: "node",
      origin_osm_id: "1420770185",
    });

    fireEvent.click(screen.getByRole("button", { name: "出発地を選ぶ" }));
    expect(submittedOrigin()).toEqual({ origin: "35.69,139.76" });

    fireEvent.click(screen.getByRole("button", { name: "要素のある出発地を選ぶ" }));
    fireEvent.click(screen.getByRole("button", { name: "GPSの出発地を選ぶ" }));
    expect(submittedOrigin()).toEqual({ origin: "35.68,139.77" });
  });
});

function destinationParam(): string {
  return "destination_0f05_id";
}

describe("経路検索できない地点", () => {
  function submitBlocked(): boolean {
    return fireEvent.submit(searchForm()) === false;
  }

  it("遠すぎる出発地では経路検索を送らず、理由を示す", () => {
    render(<HomeRouteForm routeDestinations={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "目的地を選ぶ" }));
    fireEvent.click(screen.getByRole("button", { name: "遠い出発地を選ぶ" }));

    expect(submitBlocked()).toBe(true);
    expect(markSearchStartMock).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "経路を検索" })).toBeDisabled();
    expect(baseText(screen.getByRole("alert"))).toBe(
      "経路を検索できない地点があります。地点を選び直してください。",
    );
    expect(screen.getByRole("alert").querySelector("ruby")).not.toBeNull();
  });

  it("範囲外の出発地でも経路検索を送らない", () => {
    render(<HomeRouteForm routeDestinations={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "目的地を選ぶ" }));
    fireEvent.click(screen.getByRole("button", { name: "範囲外の出発地を選ぶ" }));

    expect(submitBlocked()).toBe(true);
    expect(markSearchStartMock).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "経路を検索" })).toBeDisabled();
  });

  it("963mの目的地では経路検索を送らない", () => {
    render(
      <HomeRouteForm
        routeDestinations={[]}
        initialDestination={{
          lat: 35.6865,
          lng: 139.7589,
          address: "皇居三の丸尚蔵館",
          walkMeters: 963,
        }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "出発地を選ぶ" }));

    expect(submitBlocked()).toBe(true);
    expect(markSearchStartMock).not.toHaveBeenCalled();
  });

  it("地点を選び直すと経路検索を送れるようになる", () => {
    render(<HomeRouteForm routeDestinations={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "目的地を選ぶ" }));
    fireEvent.click(screen.getByRole("button", { name: "遠い出発地を選ぶ" }));
    expect(screen.getByRole("button", { name: "経路を検索" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "近い出発地を選ぶ" }));

    expect(screen.getByRole("button", { name: "経路を検索" })).toBeEnabled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(fireEvent.submit(searchForm())).toBe(true);
    expect(markSearchStartMock).toHaveBeenCalledTimes(1);
  });

  it("750mちょうどの地点は経路検索を送れる", () => {
    render(
      <HomeRouteForm
        routeDestinations={[]}
        initialDestination={{
          lat: 35.6865,
          lng: 139.7589,
          address: "境界の目的地",
          walkMeters: 750,
        }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "出発地を選ぶ" }));

    expect(screen.getByRole("button", { name: "経路を検索" })).toBeEnabled();
    expect(fireEvent.submit(searchForm())).toBe(true);
  });
});
