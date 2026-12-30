import { render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import {
  NearbyToiletList,
  NearbyToiletSection,
} from "@/components/features/NearbyToiletList";
import type { NearbyToilet } from "@/lib/location/nearby-toilets";

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

function byBaseText(root: ParentNode, text: string): HTMLElement {
  const match = [...root.querySelectorAll<HTMLElement>("*")].find(
    (element) => baseText(element) === text,
  );
  if (match === undefined) {
    throw new Error(`expected an element whose text is ${text}`);
  }
  return match;
}

function visibleText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt, .sr-only").forEach((node) => node.remove());
  return clone.textContent ?? "";
}

function rubyBaseText(root: Element): string {
  return [...root.querySelectorAll("ruby")]
    .map((ruby) =>
      [...ruby.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? "")
        .join(""),
    )
    .join("");
}

const TOILETS: NearbyToilet[] = [
  {
    element: { type: "node", id: 1 },
    lat: 35.69,
    lng: 139.75,
    name: "公衆トイレA",
    distanceMeters: 120,
    wheelchair: "yes",
    accessCustomers: true,
    fee: true,
    hasSteps: true,
    hasSteepSlope: true,
  },
  {
    element: { type: "way", id: 20 },
    lat: 35.691,
    lng: 139.751,
    name: null,
    distanceMeters: 200,
    wheelchair: null,
    accessCustomers: false,
    fee: false,
    hasSteps: false,
    hasSteepSlope: false,
  },
];

describe("NearbyToiletList", () => {
  it("徒歩距離、車いす状態、利用条件、料金、警告、編集リンクを表示する", () => {
    render(<NearbyToiletList toilets={TOILETS} />);

    const list = screen.getByRole("list", { name: "近くのトイレ" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(2);

    const first = within(rows[0]);
    expect(first.getByText("120m")).toBeInTheDocument();
    const firstStatus = rows[0].querySelector(".badge");
    expect(baseText(firstStatus)).toBe("車いす対応");
    expect(firstStatus).toHaveClass("badge-success");
    expect(byBaseText(rows[0], "利用条件あり")).toBeInTheDocument();
    expect(byBaseText(rows[0], "有料")).toBeInTheDocument();
    expect(byBaseText(rows[0], "階段")).toBeInTheDocument();
    expect(byBaseText(rows[0], "この道には1つ以上の階段があります。")).toBeInTheDocument();
    expect(byBaseText(rows[0], "坂道")).toBeInTheDocument();
    expect(byBaseText(rows[0], "この道には勾配8%を超える坂があります。")).toBeInTheDocument();

    const second = within(rows[1]);
    expect(second.getByText("200m")).toBeInTheDocument();
    const secondStatus = rows[1].querySelector(".badge");
    expect(baseText(secondStatus)).toBe("情報なし");
    expect(secondStatus).toHaveClass("badge-neutral");
    expect(second.queryByText((_, element) => baseText(element) === "利用条件あり")).toBeNull();
    expect(second.queryByText((_, element) => baseText(element) === "有料")).toBeNull();
  });

  it("状態、徒歩距離とGoogleマップ、警告、編集リンクの順に並べる", () => {
    render(<NearbyToiletList toilets={TOILETS} />);

    const list = screen.getByRole("list", { name: "近くのトイレ" });
    const firstRow = within(list).getAllByRole("listitem")[0];
    const status = byBaseText(firstRow, "車いす対応");
    const distance = within(firstRow).getByText("120m");
    const mapLink = within(firstRow).getByRole("link", { name: /Googleマップ/ });
    const steps = byBaseText(firstRow, "階段");
    const slope = byBaseText(firstRow, "坂道");
    const editLink = within(firstRow).getByRole("link", { name: /車いす情報を編集する/ });

    const precedes = (a: Element, b: Element) =>
      expect(
        a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    precedes(status, distance);
    precedes(distance, mapLink);
    precedes(mapLink, steps);
    precedes(steps, slope);
    precedes(slope, editLink);
  });

  it("名前があるトイレは名前のリンクを状態より上に表示する", () => {
    render(
      <NearbyToiletList toilets={[{ ...TOILETS[0], name: "神田駅" }]} />,
    );

    const list = screen.getByRole("list", { name: "近くのトイレ" });
    const row = within(list).getAllByRole("listitem")[0];
    const nameLink = within(row).getByRole("link", {
      name: /徒歩120m 車いす対応のトイレの神田駅（OpenStreetMapを開きます）/,
    });
    const status = byBaseText(row, "車いす対応");

    expect(visibleText(nameLink)).toBe("神田駅");
    expect(
      nameLink.compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("名前が無いトイレは「トイレ」のリンクを先頭に置く", () => {
    render(<NearbyToiletList toilets={[TOILETS[1]]} />);

    const list = screen.getByRole("list", { name: "近くのトイレ" });
    const row = within(list).getAllByRole("listitem")[0];
    const nameLink = within(row).getByRole("link", {
      name: /徒歩200m 情報なしのトイレのトイレ（OpenStreetMapを開きます）/,
    });
    const status = byBaseText(row, "情報なし");

    expect(visibleText(nameLink)).toBe("トイレ");
    expect(
      nameLink.compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("名前行を既定ではh3の見出しにする", () => {
    render(<NearbyToiletList toilets={[TOILETS[0]]} />);

    const heading = screen.getByRole("heading", {
      level: 3,
      name: /徒歩120m 車いす対応のトイレの公衆トイレA（OpenStreetMapを開きます）/,
    });
    expect(heading.tagName).toBe("H3");
  });

  it("見出しレベルを指定できる", () => {
    render(
      <NearbyToiletList toilets={[TOILETS[0]]} headingLevel="h4" />,
    );

    const heading = screen.getByRole("heading", {
      level: 4,
      name: /徒歩120m 車いす対応のトイレの公衆トイレA（OpenStreetMapを開きます）/,
    });
    expect(heading.tagName).toBe("H4");
  });

  it.each(["h3", "h4"] as const)(
    "トイレ名の見出し(%s)は前後の要素と重ならないよう上下に余白を取る",
    (headingLevel) => {
      render(
        <NearbyToiletList toilets={[TOILETS[0]]} headingLevel={headingLevel} />,
      );

      const heading = screen.getByRole("heading", {
        level: headingLevel === "h3" ? 3 : 4,
        name: /徒歩120m 車いす対応のトイレの公衆トイレA（OpenStreetMapを開きます）/,
      });
      expect(heading).toHaveClass("my-2");
    },
  );

  it("名前のリンクはnodeとwayのOSM要素ページを指す", () => {
    render(<NearbyToiletList toilets={TOILETS} />);

    const nodeNameLink = screen.getByRole("link", {
      name: /徒歩120m 車いす対応のトイレの公衆トイレA（OpenStreetMapを開きます）/,
    });
    const wayNameLink = screen.getByRole("link", {
      name: /徒歩200m 情報なしのトイレのトイレ（OpenStreetMapを開きます）/,
    });

    expect(nodeNameLink).toHaveAttribute(
      "href",
      "https://www.openstreetmap.org/node/1",
    );
    expect(wayNameLink).toHaveAttribute(
      "href",
      "https://www.openstreetmap.org/way/20",
    );
  });

  it("名前のリンクは新しいタブで開き、読み上げ名に距離と状態と名前を含める", () => {
    render(
      <NearbyToiletList toilets={[{ ...TOILETS[0], name: "神田駅" }]} />,
    );

    const nameLink = screen.getByRole("link", {
      name: /徒歩120m 車いす対応のトイレの神田駅（OpenStreetMapを開きます）/,
    });

    expect(nameLink).toHaveAttribute("target", "_blank");
    expect(nameLink).toHaveAttribute("rel", "noopener noreferrer");
    expect(nameLink).toHaveAccessibleName(
      "徒歩120m 車いす対応のトイレの神田駅（OpenStreetMapを開きます）（新しいタブで開きます）",
    );
  });

  it("読み上げ名にトイレの名前を含める", () => {
    render(
      <NearbyToiletList toilets={[{ ...TOILETS[0], name: "神田駅" }]} />,
    );

    expect(
      screen.getByRole("link", {
        name: "神田駅 徒歩120m 車いす対応のトイレをGoogleマップ（新しいタブで開きます）",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: "神田駅 徒歩120m 車いす対応のトイレの車いす情報を編集する（WheelMapを開きます）（新しいタブで開きます）",
      }),
    ).toBeInTheDocument();
  });

  it("車いす情報の編集リンクは通常のリンクで新しいタブに開く", () => {
    render(<NearbyToiletList toilets={TOILETS} />);

    const firstEdit = screen.getByRole("link", {
      name: /徒歩120m 車いす対応のトイレの車いす情報を編集する（WheelMapを開きます）/,
    });
    expect(firstEdit).toHaveAttribute("href", "https://wheelmap.org/nodes/1");
    expect(firstEdit).toHaveAttribute("target", "_blank");
    expect(firstEdit).toHaveAttribute("rel", "noopener noreferrer");
    expect(firstEdit).toHaveClass("link", "text-base");
    expect(firstEdit).not.toHaveClass("btn", "min-h-[44px]");
    expect(firstEdit).toHaveAccessibleName(/（新しいタブで開きます）/);

    const secondEdit = screen.getByRole("link", {
      name: /徒歩200m 情報なしのトイレの車いす情報を追加する（WheelMapを開きます）/,
    });
    expect(secondEdit).toHaveAttribute("href", "https://wheelmap.org/nodes/-20");
  });

  it("トイレの位置のGoogleマップを通常のリンクで新しいタブに開く", () => {
    render(<NearbyToiletList toilets={TOILETS} />);

    const mapLink = screen.getByRole("link", {
      name: /公衆トイレA 徒歩120m 車いす対応のトイレをGoogleマップ/,
    });
    expect(mapLink).toHaveAttribute(
      "href",
      "https://www.google.com/maps?q=35.69,139.75",
    );
    expect(mapLink).toHaveAttribute("target", "_blank");
    expect(mapLink).toHaveAttribute("rel", "noopener noreferrer");
    expect(mapLink).toHaveClass("link", "text-base");
    expect(mapLink).not.toHaveClass("btn", "min-h-[44px]");
    expect(mapLink).toHaveAccessibleName(/（新しいタブで開きます）/);
  });

  it("施設向けの車いす説明文を表示しない", () => {
    render(<NearbyToiletList toilets={TOILETS} />);

    expect(screen.queryByText("入口には段がなく、全部の部屋に段がありません。")).toBeNull();
    expect(screen.queryByText(/全面/)).toBeNull();
  });

  it("状態バッジの漢字にルビを付け、基底文字を保つ", () => {
    render(
      <NearbyToiletList
        toilets={[
          TOILETS[0],
          {
            ...TOILETS[0],
            element: { type: "node", id: 2 },
            wheelchair: "limited",
          },
          {
            ...TOILETS[0],
            element: { type: "node", id: 3 },
            wheelchair: "no",
          },
          {
            ...TOILETS[1],
            element: { type: "way", id: 4 },
            wheelchair: null,
          },
        ]}
      />,
    );

    const list = screen.getByRole("list", { name: "近くのトイレ" });
    const rows = within(list).getAllByRole("listitem");
    const states = ["車いす対応", "一部対応", "非対応", "情報なし"];

    states.forEach((state, index) => {
      const badge = rows[index].querySelector(".badge");
      expect(badge).not.toBeNull();
      if (badge === null) return;

      expect(baseText(badge)).toBe(state);
      expect(rubyBaseText(badge)).toBe(state.replace(/[ぁ-ゖー]/gu, ""));
      for (const ruby of badge.querySelectorAll("ruby")) {
        expect(ruby.querySelector("rt")?.textContent).toBeTruthy();
      }
    });
  });

  it("トイレの状態に対応したバッジの色を使う", () => {
    render(
      <NearbyToiletList
        toilets={[
          { ...TOILETS[0], wheelchair: "limited" },
          { ...TOILETS[0], element: { type: "node", id: 2 }, wheelchair: "no" },
        ]}
      />,
    );

    const list = screen.getByRole("list", { name: "近くのトイレ" });
    expect(byBaseText(list, "一部対応").closest(".badge")).toHaveClass("badge-warning");
    expect(byBaseText(list, "非対応").closest(".badge")).toHaveClass("badge-error");
  });

  it("トイレが無ければ何も表示しない", () => {
    const { container } = render(<NearbyToiletList toilets={[]} />);

    expect(container.firstChild).toBeNull();
  });
});

describe("NearbyToiletSection", () => {
  it("見出しとトイレの一覧を表示し、出典を最後に一度だけ表示する", () => {
    render(<NearbyToiletSection toilets={TOILETS} />);

    const heading = screen.getByRole("heading", { level: 2, name: "近くのトイレ" });
    expect(heading).toHaveClass("text-xl", "font-bold");
    const list = screen.getByRole("list", { name: "近くのトイレ" });
    expect(list).toBeInTheDocument();
    const attributions = screen.getAllByRole("link", {
      name: /OpenStreetMap contributors/,
    });
    expect(attributions).toHaveLength(1);
    expect(
      list.compareDocumentPosition(attributions[0]) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("トイレが無ければ見出しごと表示しない", () => {
    render(<NearbyToiletSection toilets={[]} />);

    expect(screen.queryByRole("heading", { name: "近くのトイレ" })).toBeNull();
  });
});
