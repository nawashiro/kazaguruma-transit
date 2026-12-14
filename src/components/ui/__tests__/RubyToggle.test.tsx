import { fireEvent, render, waitFor } from "@testing-library/react";

import RubyToggle from "../RubyToggle";
import { RUBY_PREFERENCE_KEY } from "@/lib/preferences/ruby-preference";

describe("RubyToggle", () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.ruby;
  });

  it("保存値がないときは有効から始める", async () => {
    const { getByRole } = render(<RubyToggle />);
    const button = getByRole("button");

    await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "true"));
    expect(button.className).toContain("my-toggle");
  });

  it("押すとルビを無効にして保存する", () => {
    document.documentElement.dataset.ruby = "on";
    const { getByRole } = render(<RubyToggle />);
    const button = getByRole("button");

    fireEvent.click(button);

    expect(document.documentElement.dataset.ruby).toBe("off");
    expect(localStorage.getItem(RUBY_PREFERENCE_KEY)).toBe("false");
    expect(button).toHaveAttribute("aria-pressed", "false");
  });

  it("保存した無効の状態を復元する", async () => {
    localStorage.setItem(RUBY_PREFERENCE_KEY, "false");
    const { getByRole } = render(<RubyToggle />);

    await waitFor(() =>
      expect(getByRole("button")).toHaveAttribute("aria-pressed", "false"),
    );
  });

  it("押すたびに状態を入れ替える", () => {
    document.documentElement.dataset.ruby = "on";
    const { getByRole } = render(<RubyToggle />);
    const button = getByRole("button");

    fireEvent.click(button);
    fireEvent.click(button);

    expect(document.documentElement.dataset.ruby).toBe("on");
    expect(localStorage.getItem(RUBY_PREFERENCE_KEY)).toBe("true");
  });
});
