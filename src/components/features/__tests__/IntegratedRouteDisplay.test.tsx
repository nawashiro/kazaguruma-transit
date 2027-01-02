import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import IntegratedRouteDisplay from "../IntegratedRouteDisplay";
import { LocationImageFigure } from "../LocationImageFigure";

const STEPS_BADGE = "階段";
const STEPS_DESCRIPTION = "この道には1つ以上の階段があります。";
const SLOPE_BADGE = "坂道";
const SLOPE_DESCRIPTION = "この道には勾配8%を超える坂があります。";

/** ルビの読みを除いた、要素が実際に表示する文字列。 */
function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

function elementsWithBaseText(text: string): Element[] {
  return [...document.querySelectorAll("body *")].filter(
    (element) => baseText(element) === text,
  );
}

function elementsWithBaseTextMatching(pattern: RegExp): Element[] {
  return [...document.querySelectorAll("body *")].filter((element) =>
    pattern.test(baseText(element)),
  );
}

function elementWithBaseText(text: string): Element {
  const match = elementsWithBaseText(text)[0];
  if (match === undefined) {
    throw new Error(`表示文字が ${text} の要素が見つかりません`);
  }
  return match;
}

function badgesWithBaseText(text: string): Element[] {
  return [...document.querySelectorAll(".badge")].filter(
    (badge) => baseText(badge) === text,
  );
}

function badgeWithText(text: string): Element {
  const badges = badgesWithBaseText(text);
  if (badges.length !== 1) {
    throw new Error(`表示文字が ${text} のバッジが ${badges.length} 個あります`);
  }
  return badges[0];
}

describe("IntegratedRouteDisplay", () => {
  const mockOriginStop = {
    stopId: "origin123",
    stopName: "出発バス停",
    distance: 0.2,
    walkingTimeMinutes: 6,
    stop_lat: 35.1,
    stop_lon: 139.1,
  };

  const mockDestinationStop = {
    stopId: "dest456",
    stopName: "到着バス停",
    distance: 0.3,
    walkingTimeMinutes: 9,
    stop_lat: 35.2,
    stop_lon: 139.2,
  };

  const mockTransferStop = {
    stopId: "transfer789",
    stopName: "乗換バス停",
    stopLat: 35.789,
    stopLon: 139.789,
  };

  const mockRoutes = [
    {
      routeId: "route1",
      routeName: "ルート1",
      routeShortName: "R1",
      routeLongName: "出発地〜乗換地ルート",
      routeColor: "FF0000",
      routeTextColor: "FFFFFF",
      departureTime: "09:30:00",
      arrivalTime: "10:15:00",
      transfers: [
        {
          transferStop: mockTransferStop,
          nextRoute: {
            routeId: "route2",
            routeName: "ルート2",
            routeShortName: "R2",
            routeLongName: "乗換地〜目的地ルート",
            routeColor: "0000FF",
            routeTextColor: "FFFFFF",
            departureTime: "10:30:00",
            arrivalTime: "11:15:00",
          },
        },
      ],
    },
  ];

  const directRoutes = [
    {
      ...mockRoutes[0],
      transfers: [],
    },
  ];

  const coordinateProps = { originLat: 35, originLng: 139, destLat: 36, destLng: 140 };

  const timelineRows = () =>
    [...document.querySelectorAll("ol.timeline > li")].map((li) => baseText(li));

  const walkEdge = "bg-primary";
  const rideEdge = "bg-accent";

  const edgeClasses = (li: Element) =>
    [...li.children]
      .filter((child) => child.tagName === "HR")
      .map((hr) => hr.className);

  it("経路をタイムラインの順序付きリストで出発地から目的地まで示す", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
      />
    );
    const timeline = document.querySelector("ol.timeline");
    expect(timeline).not.toBeNull();
    expect(timeline!.tagName).toBe("OL");
    expect(screen.queryByRole("heading", { name: "経路" })).toBeNull();
    const rows = timelineRows();
    expect(rows[0]).toContain("出発地");
    expect(rows[0]).toContain("9時24分");
    expect(rows[1]).toContain("徒歩で移動");
    expect(rows[2]).toContain("出発バス停");
    expect(rows[2]).toContain("9時30分");
    expect(rows[3]).toContain("ルート1");
    expect(rows[4]).toContain("到着バス停");
    expect(rows[4]).toContain("10時15分");
    expect(rows[5]).toContain("徒歩で移動");
    expect(rows[6]).toContain("目的地");
    expect(rows[6]).toContain("10時24分");
  });

  it("徒歩時間がない停留所は、乗降時刻をそのまま示す", () => {
    render(
      <IntegratedRouteDisplay
        originStop={{ ...mockOriginStop, walkingTimeMinutes: undefined }}
        destinationStop={{ ...mockDestinationStop, walkingTimeMinutes: undefined }}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
      />
    );

    const rows = timelineRows();
    expect(rows[0]).toContain("出発地");
    expect(rows[0]).toContain("9時30分");
    expect(rows[6]).toContain("目的地");
    expect(rows[6]).toContain("10時15分");
  });

  it("乗換経路を乗車停留所・路線名・降車停留所の順で示す", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={mockRoutes}
        type="transfer"
      />
    );
    const rows = timelineRows();
    expect(rows[0]).toContain("出発バス停");
    expect(rows[1]).toContain("ルート1");
    expect(rows[2]).toContain("乗換バス停");
    expect(rows[3]).toContain("ここで乗り換え");
    expect(rows[4]).toContain("乗換バス停");
    expect(rows[5]).toContain("ルート2");
    expect(rows[6]).toContain("到着バス停");
    expect(screen.getAllByRole("listitem").length).toBeGreaterThan(1);
  });

  it("ノードを境にエッジの色が区間から区間へ引き継がれる", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={mockRoutes}
        type="transfer"
        {...coordinateProps}
      />
    );
    const rows = [...document.querySelectorAll("ol.timeline > li")];
    expect(edgeClasses(rows[0])).toEqual([walkEdge]);
    expect(edgeClasses(rows[1])).toEqual([walkEdge, walkEdge]);
    expect(edgeClasses(rows[2])).toEqual([walkEdge, rideEdge]);
    expect(edgeClasses(rows[3])).toEqual([rideEdge, rideEdge]);
    expect(edgeClasses(rows[4])).toEqual([rideEdge, walkEdge]);
    expect(edgeClasses(rows[5])).toEqual([walkEdge, walkEdge]);
    expect(edgeClasses(rows[6])).toEqual([walkEdge, rideEdge]);
    expect(edgeClasses(rows[7])).toEqual([rideEdge, rideEdge]);
    expect(edgeClasses(rows[8])).toEqual([rideEdge, walkEdge]);
    expect(edgeClasses(rows[9])).toEqual([walkEdge, walkEdge]);
    expect(edgeClasses(rows[10])).toEqual([walkEdge]);
  });

  it("地点行を住所の表記で示し、役割の語を画面に出さない", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
        originPlace={{ role: "origin", label: "千代田区麹町1丁目3番" }}
        destinationPlace={{ role: "destination", label: "千代田区役所", address: "千代田区九段南1丁目2番" }}
      />
    );

    const rows = timelineRows();
    expect(rows[0]).toContain("千代田区麹町1丁目3番");
    expect(rows[0]).toContain("9時24分");
    expect(rows[6]).toContain("千代田区役所");
    expect(rows[6]).toContain("千代田区九段南1丁目2番");
    for (const role of ["出発地", "目的地"]) {
      const roleWords = screen.getAllByText(role, { exact: false });
      expect(roleWords.every((node) => node.classList.contains("sr-only"))).toBe(true);
    }
    expect(screen.getByRole("link", { name: /^出発地\s*千代田区麹町1丁目3番$/u })).toHaveAttribute(
      "href",
      "https://www.google.com/maps?q=35,139",
    );
    expect(
      screen.getByRole("link", {
        name: /^目的地\s*千代田区役所\s*千代田区九段南1丁目2番$/u,
      }),
    ).toHaveAttribute("href", "https://www.google.com/maps?q=36,140");
  });

  it("地点索引から得た名前も住所もルビ対象にしない", () => {
    const { container } = render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
        destinationPlace={{
          role: "destination",
          label: "神田警察署",
          address: "千代田区神田錦町三丁目10番",
          labelFromLocationIndex: true,
        }}
      />
    );

    const rows = [...container.querySelectorAll("ol.timeline > li")];
    const destinationRow = rows[rows.length - 1];
    const name = destinationRow.querySelector("a .break-words");
    const address = destinationRow.querySelector("a .font-normal.break-words");

    expect(baseText(name)).toBe("神田警察署");
    expect(name?.querySelector("ruby")).toBeNull();
    expect(baseText(address)).toContain("千代田区神田錦町三丁目10番");
    expect(address?.querySelector("ruby")).toBeNull();
  });

  it("カタログ施設の名前はルビ対象にする", () => {
    const { container } = render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
        destinationPlace={{
          role: "destination",
          label: "千代田区役所",
          address: "千代田区九段南1丁目2番",
        }}
      />
    );

    const rows = [...container.querySelectorAll("ol.timeline > li")];
    const destinationRow = rows[rows.length - 1];
    const name = destinationRow.querySelector("a .break-words");
    const address = destinationRow.querySelector("a .font-normal.break-words");

    expect(baseText(name)).toBe("千代田区役所");
    expect(name?.querySelector("ruby")).not.toBeNull();
    expect(baseText(address)).toContain("千代田区九段南1丁目2番");
    expect(address?.querySelector("ruby")).toBeNull();
  });

  it("地点表記がないときは座標の表記に退避する", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
      />
    );

    const rows = timelineRows();
    expect(rows[0]).toContain("緯度: 35.000000, 経度: 139.000000");
    expect(rows[6]).toContain("緯度: 36.000000, 経度: 140.000000");
    for (const role of ["出発地", "目的地"]) {
      const roleWords = screen.getAllByText(role, { exact: false });
      expect(roleWords.every((node) => node.classList.contains("sr-only"))).toBe(true);
    }
  });

  it("地点の行はリンクと言葉を役割の語から読み上げる", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
        originPlace={{ role: "origin", label: "千代田区麹町1丁目3番" }}
        destinationPlace={{ role: "destination", label: "千代田区麹町1丁目3番" }}
      />
    );

    for (const role of ["出発地", "目的地"]) {
      const hidden = screen.getAllByText(role);
      expect(hidden).toHaveLength(1);
      expect(hidden[0]).toHaveClass("sr-only");
    }
  });

  it("出発地と目的地をGoogleマップの地点リンクで示す", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
      />
    );
    const originLink = screen.getByRole("link", { name: /^出発地/u });
    expect(originLink).toHaveAttribute("href", "https://www.google.com/maps?q=35,139");
    expect(originLink).toHaveAttribute("target", "_blank");
    expect(originLink).toHaveAttribute("rel", "noopener noreferrer");
    const destinationLink = screen.getByRole("link", { name: /^目的地/u });
    expect(destinationLink).toHaveAttribute("href", "https://www.google.com/maps?q=36,140");
    expect(screen.getAllByRole("link", { name: /Googleマップ/ })).toHaveLength(2);
  });

  it("乗車時刻が不明なときは出発地行を表示せず時刻不明を示す", () => {
    const unknownRoutes = [
      {
        ...directRoutes[0],
        departureTime: undefined,
        arrivalTime: undefined,
      },
    ];
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={unknownRoutes}
        type="direct"
        {...coordinateProps}
      />
    );
    expect(screen.queryByText("出発地")).toBeNull();
    expect(screen.queryByText("目的地")).toBeNull();
    expect(elementsWithBaseText("時刻不明").length).toBeGreaterThan(0);
  });

  it("路線名をaccentの太字で示す", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
      />
    );
    const routeName = screen.getByText("ルート1");
    expect(routeName).toHaveClass("font-bold");
    expect(routeName).toHaveClass("text-accent");
    expect(routeName).not.toHaveClass("text-secondary-content");
    expect(routeName).not.toHaveClass("dark:text-secondary");
  });

  it("バス区間と徒歩区間、停留所の丸、路線名をテーマのアクセント色で示す", () => {
    const { container } = render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
      />,
    );
    const section = container.querySelector("section.route-result");
    expect(section).not.toBeNull();
    const nodes = [
      ...container.querySelectorAll(
        "ol.timeline > li > .timeline-middle > span",
      ),
    ];
    expect(
      nodes.some(
        (node) =>
          node.classList.contains("bg-accent") &&
          node.classList.contains("border-accent"),
      ),
    ).toBe(true);
    expect(
      nodes.some(
        (node) =>
          node.classList.contains("bg-primary") &&
          node.classList.contains("border-primary"),
      ),
    ).toBe(true);
    expect(
      container.querySelector(
        ".bg-secondary, .bg-secondary-content, .text-secondary, .text-secondary-content",
      ),
    ).toBeNull();
  });

  it("地点名の下のトイレリンクと徒歩の距離の行を同じ間隔で詰める", () => {
    const { container } = render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
        originWalkMeters={120}
        destinationWalkMeters={120}
        toiletDirectory={{
          groups: [],
          originLink: "route-toilet-origin",
          stopLinks: {
            [mockOriginStop.stopId]: "route-toilet-stop-0",
            [mockDestinationStop.stopId]: "route-toilet-stop-1",
          },
          destinationLink: "route-toilet-destination",
        }}
      />,
    );
    const originToilet = container.querySelector(
      'a[href="#route-toilet-origin"]',
    );
    expect(originToilet).not.toBeNull();
    expect(originToilet?.closest("p")).not.toHaveClass("mt-1");
    const originColumn = originToilet?.closest(".flex-1");
    expect(originColumn).not.toBeNull();
    expect(originColumn).toHaveClass("flex", "flex-col", "gap-1");
    expect(originColumn?.querySelector("time")).toBeNull();
    expect(
      originColumn?.querySelector('a[href^="https://www.google.com/maps"]'),
    ).not.toBeNull();
    expect(originToilet?.closest(".font-normal")).not.toBeNull();

    const walkLink = screen.getAllByRole("link", {
      name: /徒歩で移動\(Googleマップ\)/,
    })[0];
    expect(walkLink.parentElement).toHaveClass(
      "flex",
      "flex-col",
      "gap-1",
    );
    expect(walkLink.parentElement).not.toHaveClass("gap-2");
  });

  it("本文を16px相当で表現しカードで囲まない", () => {
    const { container } = render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
      />
    );
    expect(container.querySelector(".card")).toBeNull();
    for (const time of container.querySelectorAll("time")) {
      expect(time).toHaveClass("text-base");
      expect(time.parentElement).toHaveClass("flex-wrap");
    }
  });

  it("経路のすべての行で時刻を右端に置く", () => {
    const { container } = render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
      />
    );
    const rows = [...container.querySelectorAll("time")].map(
      (time) => time.parentElement,
    );

    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row).toHaveClass("w-full", "justify-between");
      expect(row?.lastElementChild?.tagName).toBe("TIME");
    }
  });

  it("狭い画面の写真と同じ全幅の指定を持ち、割合で縮めない", () => {
    render(
      <LocationImageFigure
        location={{
          image: {
            width: 1280,
            height: 853,
            variants: [
              {
                width: 480,
                path: "/generated/location-images/0123456789abcdef-480.webp",
              },
              {
                width: 1280,
                path: "/generated/location-images/fedcba9876543210-1280.webp",
              },
            ],
          },
          imageLicense: "https://creativecommons.org/licenses/by-sa/4.0",
        }}
        compact
      />,
    );
    const figure = document.querySelector("figure");
    const image = figure?.querySelector("img");

    expect(figure).toHaveClass("w-full", "max-w-xs");
    expect(figure).not.toHaveClass("w-2/3");
    expect(image?.getAttribute("srcset")).toContain(
      "/generated/location-images/0123456789abcdef-480.webp",
    );
  });

  it("タイムラインの全行でノード列の幅をそろえる", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={mockRoutes}
        type="transfer"
        {...coordinateProps}
      />
    );
    const middles = [...document.querySelectorAll("ol.timeline > li > .timeline-middle")];
    expect(middles.length).toBeGreaterThan(0);
    for (const middle of middles) {
      expect(middle).toHaveClass("w-4");
    }
  });

  it("ルートが見つからない場合は適切なメッセージが表示されること", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={[]}
        type="none"
      />
    );
    expect(screen.getByRole("heading", { name: "ルートが見つかりません" })).toBeInTheDocument();
    expect(baseText(document.body)).toContain(
      "この2つの地点を結ぶルートが見つかりませんでした"
    );
    expect(baseText(document.body)).toContain("別の交通手段をご検討ください");
  });

  it("徒歩区間の距離を表示し、500mを超える区間に警告を付ける", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
        originWalkMeters={537}
        destinationWalkMeters={120}
      />,
    );

    expect(
      screen.getAllByRole("link", { name: /徒歩で移動\(Googleマップ\)/ }),
    ).toHaveLength(2);
    const warning = badgeWithText("バス停から遠い");
    expect(warning.closest("p")).toHaveTextContent("537m");
    expect(screen.getByText("120m")).toBeInTheDocument();
    expect(badgesWithBaseText("バス停から遠い")).toHaveLength(1);
  });

  it("階段を通る徒歩区間にだけ階段の警告を付ける", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
        originWalkMeters={537}
        destinationWalkMeters={120}
        originWalkHasSteps
        destinationWalkHasSteps={false}
      />,
    );

    expect(badgesWithBaseText(STEPS_BADGE)).toHaveLength(1);
    const walkBlock = badgeWithText(STEPS_BADGE).closest("div") as HTMLElement;
    expect(baseText(walkBlock)).toContain("徒歩で移動(Googleマップ)");
    expect(baseText(walkBlock)).toContain("537m");
    expect(baseText(walkBlock)).toContain("バス停から遠い");
  });

  it("階段の警告はバッジと説明文を同じ行に並べる", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
        originWalkMeters={537}
        destinationWalkMeters={120}
        originWalkHasSteps
      />,
    );

    const badge = badgeWithText(STEPS_BADGE).closest(".badge")!;
    const description = elementWithBaseText(STEPS_DESCRIPTION);
    const row = badge.closest("p") as HTMLElement;

    expect(description.closest("p")).toBe(row);
    expect(badge).toHaveClass(
      "badge",
      "badge-lg",
      "badge-warning",
      "shrink-0",
      "whitespace-nowrap",
    );
    expect(row).toHaveClass("flex", "items-center", "gap-2");
    expect(row).not.toHaveClass("flex-wrap");
  });

  it("坂の警告はバッジと説明文を同じ行に並べる", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
        originWalkHasSteepSlope
      />,
    );

    const badge = badgeWithText(SLOPE_BADGE).closest(".badge")!;
    const description = elementWithBaseText(SLOPE_DESCRIPTION);
    const row = badge.closest("p") as HTMLElement;

    expect(description.closest("p")).toBe(row);
    expect(badge).toHaveClass(
      "badge",
      "badge-lg",
      "badge-warning",
      "shrink-0",
      "whitespace-nowrap",
    );
    expect(row).toHaveClass("flex", "items-center", "gap-2");
    expect(row).not.toHaveClass("flex-wrap");
  });

  it("階段の警告は「バス停から遠い 537m」の下の行に置く", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
        originWalkMeters={537}
        destinationWalkMeters={120}
        originWalkHasSteps
      />,
    );

    const distanceLine = screen.getByText("537m").closest("p") as HTMLElement;
    const steps = badgeWithText(STEPS_BADGE) as HTMLElement;

    // 距離と遠さの行に入れず、その下の行に置く。
    expect(distanceLine).not.toContainElement(steps);
    expect(steps.compareDocumentPosition(distanceLine)).toBe(
      Node.DOCUMENT_POSITION_PRECEDING,
    );
  });

  it("徒歩区間の行と行の間に余白を空ける", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
        originWalkMeters={537}
        destinationWalkMeters={120}
        originWalkHasSteps
      />,
    );

    const distanceLine = screen.getByText("537m").closest("p") as HTMLElement;
    const stepsLine = elementWithBaseText(STEPS_DESCRIPTION).closest("p") as HTMLElement;
    const block = distanceLine.parentElement as HTMLElement;

    // リンク、距離の行、階段の行を縦に積み、行の間をgapで空ける。
    expect(stepsLine.parentElement).toBe(block);
    expect(stepsLine).not.toBe(distanceLine);
    expect(block).toHaveClass("flex-col", "gap-1");
  });

  it("距離も遠さもない区間では階段の警告だけを1行で出す", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
        originWalkHasSteps
      />,
    );

    const steps = badgeWithText(STEPS_BADGE) as HTMLElement;
    const row = steps.closest("p") as HTMLElement;

    expect(baseText(row)).toBe(`${STEPS_BADGE}${STEPS_DESCRIPTION}`);
  });

  it("坂を通る徒歩区間にだけ坂の警告を付ける", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
        originWalkMeters={537}
        destinationWalkMeters={120}
        originWalkHasSteepSlope
        destinationWalkHasSteepSlope={false}
      />,
    );

    expect(badgesWithBaseText(SLOPE_BADGE)).toHaveLength(1);
  });

  it("坂の警告を階段の次の行に置く", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
        originWalkMeters={537}
        destinationWalkMeters={120}
        originWalkHasSteps
        originWalkHasSteepSlope
      />,
    );

    const steps = badgeWithText(STEPS_BADGE) as HTMLElement;
    const slope = badgeWithText(SLOPE_BADGE);
    const distanceLine = screen.getByText("537m").closest("p") as HTMLElement;

    expect(steps.compareDocumentPosition(slope)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(distanceLine).not.toContainElement(slope as HTMLElement);
    expect(slope.closest("p")).not.toBe(steps.closest("p"));
  });

  it("坂の情報がなければ坂の警告を出さない", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
        originWalkMeters={120}
        destinationWalkMeters={120}
      />,
    );

    expect(badgesWithBaseText(SLOPE_BADGE)).toHaveLength(0);
  });

  it("徒歩の警告バッジを含む行だけにルビ用の余白クラスを付ける", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
        originWalkMeters={537}
        destinationWalkMeters={120}
        originWalkHasSteps
        originWalkHasSteepSlope
      />,
    );

    const warningDistance = screen.getByText("537m").closest("p") as HTMLElement;
    const plainDistance = screen.getByText("120m").closest("p") as HTMLElement;
    const stepsLine = badgeWithText(STEPS_BADGE).closest("p") as HTMLElement;
    const slopeLine = badgeWithText(SLOPE_BADGE).closest("p") as HTMLElement;
    const walkLinks = screen.getAllByRole("link", { name: /徒歩で移動\(Googleマップ\)/ });

    expect(warningDistance).toHaveClass("walk-warning-row");
    expect(stepsLine).toHaveClass("walk-warning-row");
    expect(slopeLine).toHaveClass("walk-warning-row");
    expect(plainDistance).not.toHaveClass("walk-warning-row");
    for (const link of walkLinks) {
      expect(link).not.toHaveClass("walk-warning-row");
    }
  });

  it("遠さと階段と坂が同時に出る", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
        originWalkMeters={537}
        destinationWalkMeters={120}
        originWalkHasSteps
        originWalkHasSteepSlope
      />,
    );

    const block = badgeWithText(STEPS_BADGE).closest("div") as HTMLElement;
    expect(baseText(block)).toContain("バス停から遠い");
    expect(baseText(block)).toContain("537m");
    expect(baseText(block)).toContain(STEPS_DESCRIPTION);
    expect(baseText(block)).toContain(SLOPE_DESCRIPTION);
  });

  it("階段の情報がなければ階段の警告を出さない", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
        originWalkMeters={120}
        destinationWalkMeters={120}
      />,
    );

    expect(badgesWithBaseText(STEPS_BADGE)).toHaveLength(0);
  });

  it("徒歩距離がなくても階段の警告は出す", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
        originWalkHasSteps
      />,
    );

    expect(badgesWithBaseText(STEPS_BADGE)).toHaveLength(1);
  });

  it("徒歩距離がなければ距離も警告も表示しない", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={directRoutes}
        type="direct"
        {...coordinateProps}
      />,
    );

    expect(screen.queryByText(/^\d+m$/)).not.toBeInTheDocument();
    expect(badgesWithBaseText("バス停から遠い")).toHaveLength(0);
  });

  it("停留所が遠すぎるときは経路なしの代わりに地点と距離を示す", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={[]}
        type="none"
        {...coordinateProps}
        blockedBy={{ field: "destination", meters: 939, limitMeters: 750 }}
      />,
    );

    expect(screen.getByRole("heading", { name: "バス停が遠すぎます" })).toBeInTheDocument();
    expect(baseText(document.body)).toContain(
      "目的地は最寄りのバス停から徒歩939m",
    );
    expect(baseText(document.body)).toContain(
      "バス停から750m以内の地点を選んでください。",
    );
    expect(elementsWithBaseTextMatching(/徒歩\d+分/)).toHaveLength(0);
    expect(elementsWithBaseTextMatching(/ルートが見つかりません/)).toHaveLength(0);
  });

  it("出発地が遠すぎるときは出発地を主語にして距離を示す", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={[]}
        type="none"
        {...coordinateProps}
        blockedBy={{ field: "origin", meters: 963, limitMeters: 750 }}
      />,
    );

    expect(screen.getByRole("heading", { name: "バス停が遠すぎます" })).toBeInTheDocument();
    expect(baseText(document.body)).toContain(
      "出発地は最寄りのバス停から徒歩963m",
    );
    expect(elementsWithBaseTextMatching(/目的地は/)).toHaveLength(0);
  });

  it("案内文の距離は渡された上限をそのまま示す", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={[]}
        type="none"
        {...coordinateProps}
        blockedBy={{ field: "destination", meters: 1600, limitMeters: 1500 }}
      />,
    );

    expect(baseText(document.body)).toContain(
      "バス停から1500m以内の地点を選んでください。",
    );
  });

  it("上限を超えたときは別の優先条件を案内しない", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={[]}
        type="none"
        {...coordinateProps}
        blockedBy={{ field: "destination", meters: 1600, limitMeters: 750 }}
      />,
    );

    expect(baseText(document.body)).not.toContain("優先条件を");
  });

  it("上限を超えても地点を選び直す案内だけを出す", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={[]}
        type="none"
        {...coordinateProps}
        blockedBy={{ field: "destination", meters: 939, limitMeters: 750 }}
      />,
    );

    expect(baseText(document.body)).not.toContain("優先条件を");
  });

  it("blockedByがなければ従来どおり経路なしを示す", () => {
    render(
      <IntegratedRouteDisplay
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={[]}
        type="none"
        {...coordinateProps}
      />,
    );

    expect(screen.getByRole("heading", { name: "ルートが見つかりません" })).toBeInTheDocument();
    expect(screen.queryByText("バス停が遠すぎます")).not.toBeInTheDocument();
  });
});
