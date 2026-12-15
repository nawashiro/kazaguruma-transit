import { render, screen } from "@testing-library/react";

import Card from "../Card";

describe("Card", () => {
  it("ReactNodeの見出しにもルビを組む", () => {
    render(
      <Card title={<span>神保町</span>}>
        <p>本文</p>
      </Card>,
    );

    const heading = screen.getByRole("heading", { level: 2, name: "神保町" });
    expect(heading.querySelector("ruby")).not.toBeNull();
    expect(heading.querySelector("rt")?.textContent).toBe("じんぼうちょう");
  });
});
