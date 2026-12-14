import Link from "next/link";
import { render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import {
  BarrierBadge,
  BarrierDetailBlock,
} from "@/components/features/BarrierAccessibility";

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

function elementByBaseText(root: ParentNode, text: string): HTMLElement {
  const match = [...root.querySelectorAll<HTMLElement>("*")].find(
    (element) => baseText(element) === text,
  );
  if (match === undefined) {
    throw new Error(`expected an element whose text is ${text}`);
  }
  return match;
}

function badgeFor(label: string): HTMLElement {
  const badge = [...document.body.querySelectorAll<HTMLElement>(".badge")].find(
    (element) => baseText(element).endsWith(label),
  );
  if (badge === undefined) {
    throw new Error(`expected ${label} to be inside a badge`);
  }
  return badge;
}

describe("BarrierBadge", () => {
  it.each([
    ["yes", "全面", "badge-success"],
    ["limited", "一部", "badge-warning"],
    ["no", "非対応", "badge-error"],
  ] as const)("%s は %s を意味色の塗りバッジで示す", (wheelchair, label, color) => {
    render(<BarrierBadge wheelchair={wheelchair} />);

    const badge = badgeFor(label);
    expect(badge).toHaveClass("badge", "badge-lg", "text-xl", "font-bold", color);
    expect(badge).toHaveClass("whitespace-nowrap");
    expect(badge).not.toHaveClass("badge-outline");
  });

  it("情報なしの値でも無彩色のバッジを出す", () => {
    render(<BarrierBadge wheelchair={null} />);

    expect(badgeFor("情報なし")).toHaveClass("badge-neutral");
  });

  it("未知の値でも情報なしのバッジを出す", () => {
    render(<BarrierBadge wheelchair="bogus" />);

    expect(badgeFor("情報なし")).toHaveClass("badge-neutral");
  });

  it("アイコンに車いすの代替テキストを添え、状態文言の前に読ませる", () => {
    render(
      <Link href="/locations/location-detail/example">
        <BarrierBadge wheelchair="limited" />
      </Link>,
    );

    const badge = badgeFor("一部");
    expect(screen.getByRole("link")).toHaveAccessibleName(/車いす\s*一部/u);

    const alternative = within(badge).getByText("車いす");
    const label = within(badge).getByText("一部");
    expect(alternative).toHaveClass("sr-only");
    expect(
      alternative.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(badge.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(badge.querySelector("svg")).toHaveClass("size-6");
  });
});

describe("BarrierDetailBlock", () => {
  const relatedPages = [
    { name: "東京バリアフリーマップ", url: "https://example.test/barrier-map" },
  ];

  it("車いす情報とバリアフリー情報を別のセクションに分ける", () => {
    render(
      <BarrierDetailBlock
        wheelchair="limited"
        osmElement={{ type: "node", id: 1 }}
        relatedPages={relatedPages}
      />,
    );

    const wheelchairHeading = screen.getByRole("heading", { name: "車いす情報" });
    const barrierHeading = screen.getByRole("heading", { name: "バリアフリー情報" });
    const wheelchairSection = wheelchairHeading.closest("section");
    const barrierSection = barrierHeading.closest("section");
    expect(wheelchairSection).not.toBeNull();
    expect(barrierSection).not.toBeNull();
    if (!(wheelchairSection instanceof HTMLElement) || !(barrierSection instanceof HTMLElement)) {
      throw new Error("expected both sections");
    }

    expect(within(wheelchairSection).getByText("一部")).toBeInTheDocument();
    expect(
      within(wheelchairSection).queryByRole("link", { name: /東京バリアフリーマップ/ }),
    ).toBeNull();
    expect(
      within(barrierSection).getByRole("link", { name: /東京バリアフリーマップ/ }),
    ).toBeInTheDocument();
    expect(barrierSection.querySelector(".badge")).toBeNull();
  });

  it("関連ページがなければバリアフリー情報の見出しを出さない", () => {
    render(
      <BarrierDetailBlock
        wheelchair="yes"
        osmElement={{ type: "node", id: 1 }}
        relatedPages={[]}
      />,
    );

    expect(screen.getByRole("heading", { name: "車いす情報" })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "バリアフリー情報" }),
    ).not.toBeInTheDocument();
  });

  it("状態バッジと説明文を同じ行に並べ、バッジを折り返さない", () => {
    render(
      <BarrierDetailBlock
        wheelchair="limited"
        osmElement={{ type: "node", id: 1 }}
      />,
    );

    const badge = badgeFor("一部");
    const description = elementByBaseText(
      document.body,
      "入口には最大7センチの1段の段差があります。ほとんどの部屋には段がありません。",
    );
    expect(badge.parentElement).toBe(description.parentElement);
    expect(badge.parentElement).toHaveClass(
      "flex",
      "flex-wrap",
      "items-center",
      "gap-2",
    );
    expect(badge).toHaveClass("whitespace-nowrap");
  });

  it("情報なしの説明を追加してくださいに変える", () => {
    render(<BarrierDetailBlock wheelchair={undefined} />);

    expect(badgeFor("情報なし")).toHaveClass("badge-neutral");
    expect(
      elementByBaseText(document.body, "追加してください。"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("バリアフリー情報がありません。"),
    ).not.toBeInTheDocument();
  });

  it("状態バッジの文字と参照リンクのラベルにもルビを付け、外枠と見出し・説明文のルビを保つ", () => {
    render(
      <BarrierDetailBlock
        wheelchair="limited"
        osmElement={{ type: "node", id: 1 }}
      />,
    );

    const badge = badgeFor("一部");
    expect(baseText(badge)).toBe("車いす一部");
    const stateRuby = badge.querySelector("ruby");
    expect(stateRuby).not.toBeNull();
    expect(baseText(stateRuby)).toBe("一部");

    const referenceLink = screen.getByRole("link", {
      name: /編集する（WheelMapを開きます）/,
    });
    expect(referenceLink.querySelector("ruby")).not.toBeNull();

    expect(
      screen
        .getByRole("heading", { name: "車いす情報" })
        .querySelector("ruby"),
    ).not.toBeNull();
    expect(
      elementByBaseText(
        document.body,
        "入口には最大7センチの1段の段差があります。ほとんどの部屋には段がありません。",
      ).querySelector("ruby"),
    ).not.toBeNull();
  });

  it("状態・説明・参照リンクの後に出典を置く", () => {
    render(
      <BarrierDetailBlock
        wheelchair="limited"
        osmElement={{ type: "node", id: 1 }}
      />,
    );

    const source = screen
      .getByRole("link", { name: /OpenStreetMap contributors/ })
      .closest("p");
    if (!(source instanceof HTMLElement)) {
      throw new Error("expected the source line");
    }
    expect(source).toHaveTextContent(/© OpenStreetMap contributors.*ODbL-1\.0/);
    expect(source.querySelector("ruby")).toBeNull();

    const description = elementByBaseText(
      document.body,
      "入口には最大7センチの1段の段差があります。ほとんどの部屋には段がありません。",
    );
    const link = screen.getByRole("link", {
      name: /編集する（WheelMapを開きます）/,
    });
    expect(
      description.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      link.compareDocumentPosition(source) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("参照リンクをセカンダリボタンにし、上端に寄せない", () => {
    render(
      <BarrierDetailBlock
        wheelchair="limited"
        osmElement={{ type: "node", id: 1 }}
      />,
    );

    const link = screen.getByRole("link", {
      name: /編集する（WheelMapを開きます）/,
    });
    expect(link).toHaveClass(
      "btn",
      "btn-secondary",
      "rounded-full",
      "dark:rounded-sm",
      "min-h-[44px]",
      "h-auto",
      "text-base",
    );
    expect(link).not.toHaveClass("btn-outline", "py-2");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveTextContent("（新しいタブで開きます）");
  });
});

describe("見出しの大きさ", () => {
  it("上位の見出しは20px、下位の見出しは18pxで組む", () => {
    const { unmount } = render(
      <BarrierDetailBlock
        wheelchair="limited"
        osmElement={{ type: "node", id: 1 }}
      />,
    );
    expect(screen.getByRole("heading", { level: 2, name: "車いす情報" })).toHaveClass(
      "text-xl",
    );
    unmount();

    render(
      <BarrierDetailBlock
        wheelchair="limited"
        osmElement={{ type: "node", id: 1 }}
        headingLevel="h3"
      />,
    );
    expect(screen.getByRole("heading", { level: 3, name: "車いす情報" })).toHaveClass(
      "text-lg",
    );
    expect(screen.getByRole("heading", { level: 3, name: "車いす情報" })).not.toHaveClass(
      "text-xl",
    );
  });

  it("下位の見出しだけ太字をやめ、上位の見出しとの区別を残す", () => {
    const { unmount } = render(
      <BarrierDetailBlock
        wheelchair="limited"
        osmElement={{ type: "node", id: 1 }}
      />,
    );
    expect(screen.getByRole("heading", { level: 2, name: "車いす情報" })).toHaveClass(
      "font-bold",
    );
    unmount();

    render(
      <BarrierDetailBlock
        wheelchair="limited"
        osmElement={{ type: "node", id: 1 }}
        relatedPages={[{ name: "東京バリアフリーマップ", url: "https://example.test/bfm" }]}
        headingLevel="h3"
      />,
    );
    for (const name of ["車いす情報", "バリアフリー情報"]) {
      const heading = screen.getByRole("heading", { level: 3, name });
      for (const weight of ["font-bold", "font-semibold"]) {
        expect(heading).not.toHaveClass(weight);
      }
    }
  });

  it("下位のバリアフリー情報の見出しも18pxで組む", () => {
    render(
      <BarrierDetailBlock
        wheelchair="yes"
        osmElement={{ type: "node", id: 1 }}
        relatedPages={[{ name: "東京バリアフリーマップ", url: "https://example.test/bfm" }]}
        headingLevel="h3"
      />,
    );

    expect(
      screen.getByRole("heading", { level: 3, name: "バリアフリー情報" }),
    ).toHaveClass("text-lg");
  });
});
