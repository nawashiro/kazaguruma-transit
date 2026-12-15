import { render } from "@testing-library/react";

import RubyText from "@/lib/ruby/RubyText";

/**
 * DaisyUIのbadge・btn・tab・card-title・menu・fieldset-legendはinline-flexか
 * flexであり、rubyを直に置くと各rubyがflex項目になって字間が開く。ルビ付きの
 * 文字列は1つのインライン要素へ収め、項目を増やさない。
 */
const FLEX_CONTAINERS = [
  "btn",
  "badge",
  "tab",
  "card-title",
  "menu",
  "fieldset-legend",
] as const;

function baseText(element: Element): string {
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

describe("DaisyUIのflex部品へルビを置く", () => {
  it.each(FLEX_CONTAINERS)(
    "%sでは、ルビ付きの文字列を1つのインライン要素に収める",
    (className) => {
      const { container } = render(
        <div className={className}>
          <RubyText>停留所</RubyText>
        </div>,
      );
      const parent = container.firstElementChild;
      if (parent === null) {
        throw new Error("expected the flex container");
      }

      expect(parent.children).toHaveLength(1);
      expect(
        [...parent.childNodes].filter(
          (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
        ),
      ).toHaveLength(0);
      expect(parent.querySelectorAll("ruby").length).toBeGreaterThan(0);
      expect(baseText(parent)).toBe("停留所");
    },
  );

  it("rbを使わず、読みをrtへ置く", () => {
    const { container } = render(
      <div className="badge">
        <RubyText>停留所</RubyText>
      </div>,
    );

    expect(container.querySelector("rb")).toBeNull();
    expect(container.querySelector("rt")?.textContent).toBe("ていりゅうじょ");
  });
});
