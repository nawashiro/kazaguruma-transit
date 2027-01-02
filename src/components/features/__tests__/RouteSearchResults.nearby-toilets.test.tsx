import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import "@testing-library/jest-dom";
import RouteSearchResults from "../RouteSearchResults";
import { createRouteResultViewModel } from "@/lib/transit/route-result-model";
import type { RouteSearchResult } from "@/lib/transit/search-routes";
import type { RouteNearbyToilets } from "@/lib/location/nearby-toilets";

jest.mock("../RouteResultActions", () => function Actions() { return <button>PDF</button>; });

const query = {
  origin: { lat: 35.69, lng: 139.75 },
  destination: { lat: 35.69, lng: 139.76 },
  time: "2026-07-18T09:30",
  isDeparture: true,
  prioritizeSpeed: false,
};

function toilet(id: number, distanceMeters: number) {
  return {
    element: { type: "node" as const, id },
    lat: 35.69,
    lng: 139.75,
    name: `施設${id}`,
    distanceMeters,
    wheelchair: "yes" as const,
    accessCustomers: false,
    fee: false,
    hasSteps: false,
    hasSteepSlope: false,
  };
}

function directResult(): Extract<RouteSearchResult, { status: "success" }> {
  const routeInfo = createRouteResultViewModel(
    {
      journeys: [
        {
          from: "乗車バス停",
          to: "降車バス停",
          departure: "09:30:00",
          arrival: "10:15:00",
          duration: 45,
          transfers: 0,
        },
      ],
      stops: [
        { id: "origin-stop", name: "乗車バス停", distance: 0.1, lat: 35.69, lng: 139.75 },
        { id: "destination-stop", name: "降車バス停", distance: 0.1, lat: 35.69, lng: 139.76 },
      ],
    },
    query.origin,
    query.destination,
  );
  return {
    status: "success",
    query,
    routeInfo: {
      ...routeInfo,
      originPlace: { role: "origin", label: "出発地の施設" },
      destinationPlace: { role: "destination", label: "目的地の施設" },
    },
  };
}

function transferResult(): Extract<RouteSearchResult, { status: "success" }> {
  const routeInfo = createRouteResultViewModel(
    {
      journeys: [
        {
          from: "乗車バス停",
          to: "降車バス停",
          departure: "09:30:00",
          arrival: "10:15:00",
          duration: 45,
          transfers: 1,
          segments: [
            { from: "乗車バス停", to: "乗換バス停", departure: "09:30:00", arrival: "09:50:00", duration: 20, route: "路線1" },
            { from: "乗換バス停", to: "降車バス停", departure: "09:55:00", arrival: "10:15:00", duration: 20, route: "路線2" },
          ],
          transferInfo: { stop: "乗換バス停", waitTime: 5, location: { lat: 35.695, lng: 139.755 } },
        },
      ],
      stops: [
        { id: "origin-stop", name: "乗車バス停", distance: 0.1, lat: 35.69, lng: 139.75 },
        { id: "destination-stop", name: "降車バス停", distance: 0.1, lat: 35.69, lng: 139.76 },
      ],
    },
    query.origin,
    query.destination,
  );
  return {
    status: "success",
    query,
    routeInfo: {
      ...routeInfo,
      destinationPlace: { role: "destination", label: "目的地の施設" },
    },
  };
}

function nearbyToilets(): RouteNearbyToilets {
  return {
    origin: [toilet(5, 60)],
    byStopId: {
      "origin-stop": [toilet(1, 120)],
      "transfer-stop": [toilet(2, 50)],
      "destination-stop": [toilet(3, 80)],
    },
    destination: [toilet(4, 200)],
  };
}

function openAllGroups(): void {
  act(() => {
    document.querySelectorAll<HTMLDetailsElement>("details").forEach((details) => {
      details.open = true;
    });
  });
}

describe("RouteSearchResultsの近隣トイレ", () => {
  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("タイムラインには目次リンクだけを置き、トイレ本文を置かない", () => {
    render(
      <RouteSearchResults result={directResult()} nearbyToilets={nearbyToilets()} />,
    );

    const timeline = document.querySelector("ol.timeline");
    expect(timeline).not.toBeNull();
    expect(timeline).not.toHaveClass("timeline-box");
    expect(document.querySelector(".timeline-box")).toBeNull();
    expect(within(timeline as HTMLElement).queryByText("120m")).toBeNull();
    expect(within(timeline as HTMLElement).queryByText("80m")).toBeNull();
    expect(within(timeline as HTMLElement).queryByText("200m")).toBeNull();

    expect(
      within(timeline as HTMLElement).getByRole("link", { name: "出発地の施設のトイレ" }),
    ).toHaveAttribute("href", "#route-toilet-origin");
    expect(
      within(timeline as HTMLElement).getByRole("link", { name: "乗車バス停のトイレ" }),
    ).toHaveAttribute("href", "#route-toilet-stop-0");
    expect(
      within(timeline as HTMLElement).getByRole("link", { name: "降車バス停のトイレ" }),
    ).toHaveAttribute("href", "#route-toilet-stop-1");
    expect(
      within(timeline as HTMLElement).getByRole("link", { name: "目的地の施設のトイレ" }),
    ).toHaveAttribute("href", "#route-toilet-destination");
  });

  it("下に「トイレ」の見出しと場所名の小見出しでまとめ、場所ごとの行を表示する", () => {
    render(
      <RouteSearchResults result={directResult()} nearbyToilets={nearbyToilets()} />,
    );
    openAllGroups();

    const heading = screen.getByRole("heading", { level: 2, name: "トイレ" });
    const section = heading.closest("section");
    expect(section).not.toBeNull();
    expect(
      within(section as HTMLElement).getByRole("heading", { level: 3, name: "出発地の施設の近く" }),
    ).toBeInTheDocument();
    expect(
      within(section as HTMLElement).getByRole("heading", { level: 3, name: "乗車バス停の近く" }),
    ).toBeInTheDocument();
    expect(
      within(section as HTMLElement).getByRole("heading", { level: 3, name: "降車バス停の近く" }),
    ).toBeInTheDocument();
    expect(
      within(section as HTMLElement).getByRole("heading", { level: 3, name: "目的地の施設の近く" }),
    ).toBeInTheDocument();

    const originPlaceList = within(section as HTMLElement).getByRole("list", {
      name: "出発地の施設の近くのトイレ",
    });
    expect(within(originPlaceList).getByText("60m")).toBeInTheDocument();

    const originList = within(section as HTMLElement).getByRole("list", {
      name: "乗車バス停の近くのトイレ",
    });
    expect(within(originList).getByText("120m")).toBeInTheDocument();
    expect(
      within(originList).getByRole("link", {
        name: /施設1 徒歩120m 車いす対応のトイレをGoogleマップ/,
      }),
    ).toBeInTheDocument();
    expect(
      within(originList).getByRole("heading", {
        level: 4,
        name: /徒歩120m 車いす対応のトイレの施設1（OpenStreetMapを開きます）/,
      }),
    ).toBeInTheDocument();
    expect(
      within(originList).getByRole("link", {
        name: /徒歩120m 車いす対応のトイレの施設1（OpenStreetMapを開きます）/,
      }),
    ).toHaveAttribute("href", "https://www.openstreetmap.org/node/1");
    expect(within(originList).queryByText("トイレ")).toBeNull();

    const toiletHeading = screen.getByRole("heading", { level: 2, name: "トイレ" });
    const pdf = screen.getByRole("button", { name: "PDF" });
    expect(
      toiletHeading.compareDocumentPosition(pdf) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    const destinationList = within(section as HTMLElement).getByRole("list", {
      name: "目的地の施設の近くのトイレ",
    });
    expect(within(destinationList).getByText("200m")).toBeInTheDocument();

    const attributions = within(section as HTMLElement).getAllByRole("link", {
      name: /OpenStreetMap contributors/,
    });
    expect(attributions).toHaveLength(1);
    expect(
      (originList as HTMLElement).compareDocumentPosition(attributions[0]) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("名前も住所も無い出発地と目的地では役割の名前を見出しにする", () => {
    const base = directResult();
    const result = {
      ...base,
      routeInfo: {
        ...base.routeInfo,
        originPlace: {
          role: "origin" as const,
          label: "緯度: 35.690000, 経度: 139.750000",
        },
        destinationPlace: {
          role: "destination" as const,
          label: "緯度: 35.690000, 経度: 139.760000",
        },
      },
    };
    render(
      <RouteSearchResults result={result} nearbyToilets={nearbyToilets()} />,
    );
    openAllGroups();

    const heading = screen.getByRole("heading", { level: 2, name: "トイレ" });
    const section = heading.closest("section");
    expect(section).not.toBeNull();
    expect(
      within(section as HTMLElement).getByRole("heading", {
        level: 3,
        name: "出発地の近く",
      }),
    ).toBeInTheDocument();
    expect(
      within(section as HTMLElement).getByRole("heading", {
        level: 3,
        name: "目的地の近く",
      }),
    ).toBeInTheDocument();
    expect(
      within(section as HTMLElement).getByRole("list", {
        name: "出発地の近くのトイレ",
      }),
    ).toBeInTheDocument();
    expect(
      within(section as HTMLElement).getByRole("list", {
        name: "目的地の近くのトイレ",
      }),
    ).toBeInTheDocument();
  });

  it("目次リンクのIDと同じ場所の見出しが下にある", () => {
    render(
      <RouteSearchResults result={directResult()} nearbyToilets={nearbyToilets()} />,
    );

    const target = document.getElementById("route-toilet-stop-0");
    expect(target).not.toBeNull();
    expect(target?.tagName).toBe("DETAILS");
    expect(target?.querySelector("summary h3")).toHaveAttribute(
      "id",
      "route-toilet-stop-0-heading",
    );
    expect(target).toHaveAccessibleName("乗車バス停の近く");
    expect(screen.getByRole("link", { name: "乗車バス停のトイレ" })).toHaveAttribute(
      "href",
      "#route-toilet-stop-0",
    );
  });

  it("乗換バス停の到着と出発が並んでも、目次リンクと小見出しは1回だけ", () => {
    render(
      <RouteSearchResults result={transferResult()} nearbyToilets={nearbyToilets()} />,
    );

    expect(
      screen.getAllByRole("link", { name: "乗換バス停のトイレ" }),
    ).toHaveLength(1);
    expect(
      screen.getAllByRole("heading", { level: 3, name: "乗換バス停の近く" }),
    ).toHaveLength(1);
    expect(screen.getByRole("link", { name: "乗換バス停のトイレ" })).toHaveAttribute(
      "href",
      "#route-toilet-stop-1",
    );
  });

  it("300m以内にトイレがない地点があるときは、その場所の目次リンクと小見出しを出さない", () => {
    render(
      <RouteSearchResults
        result={directResult()}
        nearbyToilets={{
          origin: [],
          byStopId: { "origin-stop": [toilet(1, 120)], "destination-stop": [] },
          destination: [],
        }}
      />,
    );

    expect(screen.getByRole("link", { name: "乗車バス停のトイレ" })).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "降車バス停のトイレ" }),
    ).toBeNull();
    expect(
      screen.queryByRole("heading", { level: 3, name: "降車バス停の近く" }),
    ).toBeNull();
  });

  it("経路がない案内ではトイレの目次も一覧も表示しない", () => {
    const result: Extract<RouteSearchResult, { status: "success" }> = {
      status: "success",
      query,
      routeInfo: createRouteResultViewModel(undefined, query.origin, query.destination),
    };

    render(<RouteSearchResults result={result} nearbyToilets={nearbyToilets()} />);

    expect(screen.queryByRole("heading", { level: 2, name: "トイレ" })).toBeNull();
    expect(
      screen.queryByRole("link", { name: /のトイレ$/ }),
    ).toBeNull();
    expect(
      screen.queryByRole("list", { name: /の近くのトイレ/ }),
    ).toBeNull();
  });

  it("場所ごとのトイレを初期状態で閉じたdetailsにまとめる", () => {
    render(
      <RouteSearchResults result={directResult()} nearbyToilets={nearbyToilets()} />,
    );

    const section = screen
      .getByRole("heading", { level: 2, name: "トイレ" })
      .closest("section");
    expect(section).not.toBeNull();
    const groups = Array.from(
      (section as HTMLElement).querySelectorAll<HTMLDetailsElement>("details"),
    );
    expect(groups.map((group) => group.id)).toEqual([
      "route-toilet-origin",
      "route-toilet-stop-0",
      "route-toilet-stop-1",
      "route-toilet-destination",
    ]);
    for (const group of groups) {
      expect(group.open).toBe(false);
      expect(group).toHaveClass("collapse");
      const summary = group.querySelector("summary");
      expect(summary).toHaveClass("collapse-title");
      expect(summary?.querySelector("h3")).toHaveAttribute(
        "id",
        `${group.id}-heading`,
      );
      expect(group).toHaveAttribute("aria-labelledby", `${group.id}-heading`);
      const content = group.querySelector(".collapse-content");
      expect(content).not.toBeNull();
      expect(content?.querySelector("ul")).not.toBeNull();
    }
  });

  it("ハッシュがある初期表示では対象の場所だけを開く", async () => {
    window.history.replaceState(null, "", "/#route-toilet-stop-0");
    render(
      <RouteSearchResults result={directResult()} nearbyToilets={nearbyToilets()} />,
    );

    await waitFor(() => {
      expect(document.getElementById("route-toilet-stop-0")?.hasAttribute("open")).toBe(true);
    });
    expect(document.getElementById("route-toilet-origin")?.hasAttribute("open")).toBe(false);
    expect(document.getElementById("route-toilet-destination")?.hasAttribute("open")).toBe(false);
  });

  it("hashchangeで指定された場所の折りたたみを開く", () => {
    render(
      <RouteSearchResults result={directResult()} nearbyToilets={nearbyToilets()} />,
    );
    const target = document.getElementById("route-toilet-stop-1");
    expect(target?.hasAttribute("open")).toBe(false);

    act(() => {
      window.history.replaceState(null, "", "/#route-toilet-stop-1");
      window.dispatchEvent(new Event("hashchange"));
    });

    expect(target?.hasAttribute("open")).toBe(true);
  });

  it("同じハッシュへの再クリックでも対象の折りたたみを開く", () => {
    window.history.replaceState(null, "", "/#route-toilet-origin");
    render(
      <RouteSearchResults result={directResult()} nearbyToilets={nearbyToilets()} />,
    );
    const target = document.getElementById("route-toilet-origin");
    expect(target?.hasAttribute("open")).toBe(true);
    act(() => {
      if (target instanceof HTMLDetailsElement) {
        target.open = false;
      }
    });

    fireEvent.click(
      screen.getByRole("link", { name: "出発地の施設のトイレ" }),
    );

    expect(target?.hasAttribute("open")).toBe(true);
  });

  it("場所の見出しはキーボードで操作できるネイティブのsummaryにある", () => {
    render(
      <RouteSearchResults result={directResult()} nearbyToilets={nearbyToilets()} />,
    );
    const details = document.getElementById("route-toilet-stop-0") as HTMLDetailsElement;
    const summary = details.querySelector("summary") as HTMLElement;

    summary.focus();
    expect(summary).toHaveFocus();
    expect(summary.querySelector("h3")).not.toBeNull();
    fireEvent.click(summary);
    expect(details.open).toBe(true);
  });
});
