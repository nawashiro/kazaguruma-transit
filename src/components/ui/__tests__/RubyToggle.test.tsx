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
    const toggle = getByRole("switch", { name: "ルビ" });

    await waitFor(() => expect(toggle).toBeChecked());
    expect(toggle).toHaveClass("toggle");
    expect(toggle).not.toHaveClass("my-toggle");
    expect(toggle).toHaveAttribute("type", "checkbox");
    expect(toggle.parentElement).toHaveClass(
      "min-h-[44px]",
      "min-w-[44px]",
      "cursor-pointer",
    );
    expect(toggle.parentElement).toHaveTextContent("ルビ");
    expect(toggle.parentElement).not.toHaveTextContent(/ON|OFF/);
  });

  it("押すとルビを無効にして保存する", () => {
    document.documentElement.dataset.ruby = "on";
    const { getByRole } = render(<RubyToggle />);
    const toggle = getByRole("switch", { name: "ルビ" });

    fireEvent.click(toggle);

    expect(document.documentElement.dataset.ruby).toBe("off");
    expect(localStorage.getItem(RUBY_PREFERENCE_KEY)).toBe("false");
    expect(toggle).not.toBeChecked();
  });

  it("保存した無効の状態を復元する", async () => {
    localStorage.setItem(RUBY_PREFERENCE_KEY, "false");
    const { getByRole } = render(<RubyToggle />);

    await waitFor(() =>
      expect(getByRole("switch", { name: "ルビ" })).not.toBeChecked(),
    );
  });

  it("押すたびに状態を入れ替える", () => {
    document.documentElement.dataset.ruby = "on";
    const { getByRole } = render(<RubyToggle />);
    const toggle = getByRole("switch", { name: "ルビ" });

    fireEvent.click(toggle);
    fireEvent.click(toggle);

    expect(document.documentElement.dataset.ruby).toBe("on");
    expect(localStorage.getItem(RUBY_PREFERENCE_KEY)).toBe("true");
    expect(toggle).toBeChecked();
  });
});
