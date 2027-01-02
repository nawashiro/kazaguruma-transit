import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import ThemeToggle from "../ThemeToggle";

describe("ThemeToggle", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: () => ({ matches: false }),
    });
  });

  it("テーマ切替に可視ラベルと44pxの操作領域を持ち、アイコンに頼らない", () => {
    render(<ThemeToggle />);

    const toggle = screen.getByRole("switch", { name: "テーマ" });
    const label = toggle.parentElement;
    expect(toggle).toHaveClass("toggle");
    expect(toggle).not.toHaveClass("theme-controller");
    expect(toggle).toHaveAttribute("type", "checkbox");
    expect(label).toHaveClass(
      "min-h-[44px]",
      "min-w-[44px]",
      "cursor-pointer",
    );
    expect(label).toHaveTextContent("テーマ");
    expect(label?.querySelector("svg")).toBeNull();
    expect(label?.querySelector(".sr-only")).toBeNull();
    fireEvent.click(toggle);
    expect(toggle).toHaveAccessibleName("テーマ");
  });

  it("プロジェクト用のライト／ダークテーマを適用し、保存値はlight/darkのまま保つ", async () => {
    render(<ThemeToggle />);

    await waitFor(() =>
      expect(document.documentElement).toHaveAttribute(
        "data-theme",
        "kazaguruma-light",
      ),
    );

    const toggle = screen.getByRole("switch", { name: "テーマ" });
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);

    expect(document.documentElement).toHaveAttribute(
      "data-theme",
      "kazaguruma-dark",
    );
    expect(localStorage.getItem("theme")).toBe("dark");
    expect(toggle).toBeChecked();
    expect(toggle).toHaveAccessibleName("テーマ");

    fireEvent.click(toggle);

    expect(document.documentElement).toHaveAttribute(
      "data-theme",
      "kazaguruma-light",
    );
    expect(localStorage.getItem("theme")).toBe("light");
    expect(toggle).not.toBeChecked();
  });

  it("保存値darkを復元し、保存値がなければシステム設定を使う", async () => {
    localStorage.setItem("theme", "dark");
    const first = render(<ThemeToggle />);
    await waitFor(() =>
      expect(document.documentElement).toHaveAttribute(
        "data-theme",
        "kazaguruma-dark",
      ),
    );
    first.unmount();

    localStorage.clear();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: () => ({ matches: true }),
    });
    render(<ThemeToggle />);
    await waitFor(() =>
      expect(document.documentElement).toHaveAttribute(
        "data-theme",
        "kazaguruma-dark",
      ),
    );
  });
});
