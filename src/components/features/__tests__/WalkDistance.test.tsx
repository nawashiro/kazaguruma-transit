import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { SlopeWarning, StepsWarning, WalkDistance, WalkWarning } from "../WalkDistance";

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

function warningBadge(container: HTMLElement): Element {
  const badge = container.querySelector(".badge");
  if (badge === null) {
    throw new Error("expected the warning badge");
  }
  return badge;
}

describe("WalkDistance", () => {
  it("徒歩距離をメートルの整数で示し、分からないときは何も描かない", () => {
    const { rerender } = render(<WalkDistance walkMeters={537} />);
    expect(screen.getByText("537m")).toBeInTheDocument();

    rerender(<WalkDistance walkMeters={undefined} />);
    expect(screen.queryByText(/m$/)).not.toBeInTheDocument();
  });
});

describe("WalkWarning", () => {
  it("警告線以下では何も描かない", () => {
    const { container } = render(<WalkWarning walkMeters={500} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("500mを超えるとバス停から遠いと示す", () => {
    const { container } = render(<WalkWarning walkMeters={537} />);
    const label = warningBadge(container);
    expect(baseText(label)).toBe("バス停から遠い");
    expect(label.querySelector("ruby")).not.toBeNull();
    expect(label.closest(".badge")).toHaveClass("badge", "badge-warning");
  });

  it("750mを超えるとバス停から遠すぎと示す", () => {
    const { container } = render(<WalkWarning walkMeters={939} />);
    const label = warningBadge(container);
    expect(baseText(label)).toBe("バス停から遠すぎ");
    expect(label.querySelector("ruby")).not.toBeNull();
    expect(label.closest(".badge")).toHaveClass("badge", "badge-neutral");
  });
});

describe("道のりの障害", () => {
  it("階段と坂をそれぞれ別のバッジで示す", () => {
    const { container } = render(
      <>
        <StepsWarning containsSteps />
        <SlopeWarning containsSteepSlope />
      </>,
    );
    const badges = [...container.querySelectorAll(".badge")];

    expect(badges).toHaveLength(2);
    expect(baseText(badges[0])).toBe("階段");
    expect(badges[0].querySelector("ruby")).not.toBeNull();
    expect(baseText(badges[1])).toBe("坂道");
    expect(badges[1].querySelector("ruby")).not.toBeNull();
    expect(baseText(container)).toContain("この道には1つ以上の階段があります。");
    expect(baseText(container)).toContain("この道には勾配8%を超える坂があります。");
  });

  it("障害が無ければ何も描かない", () => {
    const { container } = render(
      <>
        <StepsWarning containsSteps={false} />
        <SlopeWarning containsSteepSlope={false} />
      </>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
