import { render } from "@testing-library/react";

import Ruby from "../Ruby";

function plainText(element: Element): string {
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

describe("Ruby", () => {
  it("辞書の語にルビを組む", () => {
    const { container } = render(<Ruby text="神保町" />);
    const ruby = container.querySelector("ruby");
    const rt = ruby?.querySelector("rt");

    expect(ruby === null ? "" : plainText(ruby)).toBe("神保町");
    expect(rt?.textContent).toBe("じんぼうちょう");
    expect(rt?.getAttribute("aria-hidden")).toBe("true");
  });

  it("ルビを含む文字列を1つのインライン要素で包む", () => {
    const { container } = render(<Ruby text="神田神保町一丁目" />);
    const wrapper = container.firstElementChild;

    expect(wrapper?.tagName).toBe("SPAN");
    expect(wrapper?.querySelectorAll("ruby").length).toBeGreaterThan(0);
    expect(wrapper === null ? "" : plainText(wrapper)).toBe("神田神保町一丁目");
  });

  it("長い語を優先して読む", () => {
    const { container } = render(<Ruby text="神田神保町" />);
    const readings = [...container.querySelectorAll("rt")].map(
      (rt) => rt.textContent,
    );

    expect(readings).toEqual(["かんだ", "じんぼうちょう"]);
  });

  it("辞書にない語は素の文字で表示する", () => {
    const { container } = render(<Ruby text="かながな" />);

    expect(container.querySelector("ruby")).toBeNull();
    expect(container.textContent).toBe("かながな");
  });

  it("時刻にはルビを付けない", () => {
    const { container } = render(<Ruby text="9時49分" />);

    expect(container.querySelector("ruby")).toBeNull();
    expect(container.textContent).toBe("9時49分");
  });
});
