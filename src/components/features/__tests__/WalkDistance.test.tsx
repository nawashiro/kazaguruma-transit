import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { SlopeWarning, StepsWarning, WalkDistance, WalkWarning } from "../WalkDistance";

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
    render(<WalkWarning walkMeters={537} />);
    expect(screen.getByText("バス停から遠い")).toHaveClass("badge", "badge-warning", "ruby-text");
  });

  it("750mを超えるとバス停から遠すぎと示す", () => {
    render(<WalkWarning walkMeters={939} />);
    expect(screen.getByText("バス停から遠すぎ")).toHaveClass("badge", "badge-neutral", "ruby-text");
  });
});

describe("道のりの障害", () => {
  it("階段と坂をそれぞれ別のバッジで示す", () => {
    render(
      <>
        <StepsWarning containsSteps />
        <SlopeWarning containsSteepSlope />
      </>,
    );
    expect(screen.getByText("階段")).toHaveClass("ruby-text");
    expect(screen.getByText("この道には1つ以上の階段があります。")).toBeInTheDocument();
    expect(screen.getByText("坂道")).toHaveClass("ruby-text");
    expect(screen.getByText("この道には勾配8%を超える坂があります。")).toBeInTheDocument();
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
