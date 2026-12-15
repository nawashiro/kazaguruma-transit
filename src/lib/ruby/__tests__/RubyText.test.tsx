import { render } from "@testing-library/react";

import RubyText from "../RubyText";

function baseText(element: Element): string {
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

describe("RubyText", () => {
  it("既存のruby・rt・rpを変更せず、入れ子のrubyを作らない", () => {
    const { container } = render(
      <RubyText>
        <p>
          「<ruby>神保町<rt>じんぼうちょう</rt></ruby>」へむかう
        </p>
      </RubyText>,
    );

    const rubies = container.querySelectorAll("ruby");
    expect(rubies).toHaveLength(1);
    expect(baseText(rubies[0])).toBe("神保町");
    expect(rubies[0].querySelector("rt")?.textContent).toBe("じんぼうちょう");
    expect(container.querySelector("ruby ruby")).toBeNull();
  });
});
