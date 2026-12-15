import { render, screen, within } from "@testing-library/react";
import DirectWalkNotice from "../DirectWalkNotice";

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

const notice = {
  walkMinutes: 23,
  walkMeters: 740,
  href: "https://www.google.com/maps/dir/?api=1&origin=35.69,139.75&destination=35.7,139.76&travelmode=walking",
};

function card(): HTMLElement {
  const heading = screen.getByRole("heading", {
    level: 2,
    name: /徒歩/,
  });
  const section = heading.closest("section");
  if (!(section instanceof HTMLElement)) {
    throw new Error("徒歩の提案のカードがありません");
  }
  return section;
}

describe("DirectWalkNotice", () => {
  it("徒歩の所要時間と距離を述べる", () => {
    render(<DirectWalkNotice {...notice} />);

    expect(
      elementByBaseText(document.body, "目的地まで徒歩で約23分・約740mです。"),
    ).toBeInTheDocument();
  });

  it("バスより早く着く可能性を断定せずに述べる", () => {
    render(<DirectWalkNotice {...notice} />);

    expect(
      elementByBaseText(document.body, "バスを待つより早く着くかもしれません。"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/必ず/)).toBeNull();
  });

  it("徒歩の経路を新しいタブで開くリンクを添える", () => {
    render(<DirectWalkNotice {...notice} />);

    const link = within(card()).getByRole("link", {
      name: "徒歩の経路をGoogleマップで開く",
    });
    expect(link).toHaveAttribute("href", notice.href);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  });

  it("お知らせと同じカードの見出しで組む", () => {
    render(<DirectWalkNotice {...notice} />);

    const section = card();
    expect(section).toHaveClass("card", "card-border");
    const heading = within(section).getByRole("heading", { level: 2 });
    expect(heading).toHaveClass("card-title");
    expect(heading.querySelector("svg.lucide-info")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(section).not.toHaveAttribute("aria-label");
  });

  it("階段と坂の注記を、リンクより上に表示する", () => {
    render(<DirectWalkNotice {...notice} hasSteps hasSteepSlope />);

    const section = card();
    const steps = elementByBaseText(section, "階段");
    const slope = elementByBaseText(section, "坂道");
    const link = within(section).getByRole("link", {
      name: "徒歩の経路をGoogleマップで開く",
    });
    expect(
      steps.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      slope.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      steps.compareDocumentPosition(slope) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      elementByBaseText(section, "この道には1つ以上の階段があります。"),
    ).toBeInTheDocument();
    expect(
      elementByBaseText(section, "この道には勾配8%を超える坂があります。"),
    ).toBeInTheDocument();
  });

  it("障害が無ければ注記を出さない", () => {
    render(<DirectWalkNotice {...notice} />);

    expect(screen.queryByText("階段")).toBeNull();
    expect(screen.queryByText("坂道")).toBeNull();
  });

  it("距離は整数のメートルで示す", () => {
    render(<DirectWalkNotice {...notice} walkMeters={739.6} />);

    expect(
      elementByBaseText(document.body, "目的地まで徒歩で約23分・約740mです。"),
    ).toBeInTheDocument();
  });
});
