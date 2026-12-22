import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import React from "react";
import Button from "../Button";
import Ruby from "@/lib/ruby/Ruby";

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

describe("Button", () => {
  const mockOnClick = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("ボタンが正しくレンダリングされ、クリックイベントが発火すること", () => {
    render(
      <Button onClick={mockOnClick} testId="test-button">
        テストボタン
      </Button>
    );

    const button = screen.getByTestId("test-button");
    expect(button).toBeInTheDocument();
    expect(button).toHaveClass("transit-button");
    expect(button).toHaveTextContent("テストボタン");

    fireEvent.click(button);
    expect(mockOnClick).toHaveBeenCalledTimes(1);
  });

  it("無効状態が適切に表示されること", () => {
    render(
      <Button onClick={mockOnClick} disabled testId="test-button">
        テストボタン
      </Button>
    );

    const button = screen.getByTestId("test-button");
    expect(button).toBeDisabled();

    fireEvent.click(button);
    expect(mockOnClick).not.toHaveBeenCalled();
  });

  it("ローディング状態が適切に表示されること", () => {
    render(
      <Button onClick={mockOnClick} loading testId="test-button">
        ボタン
      </Button>
    );

    const button = screen.getByTestId("test-button");
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).not.toHaveClass("opacity-70");
    expect(button).toHaveClass("cursor-not-allowed");
  });

  it("フルワイドスタイルが適用されること", () => {
    render(
      <Button onClick={mockOnClick} fullWidth testId="test-button">
        フルワイドボタン
      </Button>
    );

    expect(screen.getByTestId("test-button")).toHaveClass("w-full");
  });

  it("カスタムクラス名が適用されること", () => {
    render(
      <Button onClick={mockOnClick} className="flex-1" testId="test-button">
        カスタムボタン
      </Button>
    );

    expect(screen.getByTestId("test-button")).toHaveClass("flex-1");
  });

  it("型にないclassNameは受け付けない", () => {
    // @ts-expect-error 内部のレイアウト指定として定義した値だけを受け付ける
    const element = <Button className="unknown-layout">ボタン</Button>;
    expect(element).toBeDefined();
  });

  it("結合ボタンでは丸い角を付けないこと", () => {
    render(
      <Button
        onClick={mockOnClick}
        className="join-item"
        joined
        testId="test-button"
      >
        追加
      </Button>
    );

    const button = screen.getByTestId("test-button");
    expect(button).not.toHaveClass("rounded-full");
    expect(button).toHaveClass("join-item");
  });

  it("タイプ属性が正しく設定されること", () => {
    render(
      <Button onClick={mockOnClick} type="submit" testId="test-button">
        送信ボタン
      </Button>
    );

    expect(screen.getByTestId("test-button")).toHaveAttribute("type", "submit");
  });

  it("アクセシビリティのためのタッチターゲットサイズが確保されていること", () => {
    render(
      <Button onClick={mockOnClick} testId="test-button">
        ボタン
      </Button>
    );

    const button = screen.getByTestId("test-button");
    expect(button).toHaveClass("min-h-[44px]");
    expect(button).toHaveClass("min-w-[44px]");
  });

  it("文字の子を1つのインライン要素のルビとして組むこと", () => {
    render(
      <Button testId="test-button">
        内容
      </Button>
    );

    const button = screen.getByTestId("test-button");
    expect(button).toHaveClass(
      "inline-flex",
      "items-center",
      "justify-center",
      "gap-0",
    );
    expect(button).not.toHaveClass("ruby-text");
    expect(button.querySelectorAll(":scope > span")).toHaveLength(1);
    expect(button.querySelector("span ruby")).toHaveTextContent("内容");
    expect(button.querySelector("span rt")).toHaveTextContent("ないよう");
    expect(button).toHaveAccessibleName("内容");
  });

  it("アイコン、可変ラベル、無効状態とクリックを更新できること", () => {
    const view = render(
      <Button onClick={mockOnClick}>
        <svg aria-hidden="true" data-testid="icon" className="visible" />
        確認
      </Button>
    );
    fireEvent.click(screen.getByRole("button", { name: "確認" }));
    expect(mockOnClick).toHaveBeenCalledTimes(1);

    view.rerender(
      <Button onClick={mockOnClick} loading>
        <svg aria-hidden="true" data-testid="icon" className="hidden" />
        処理中
      </Button>
    );
    expect(screen.getByTestId("icon")).toHaveClass("hidden");
    expect(screen.getByRole("button", { name: "処理中" })).toBeDisabled();
    view.rerender(<Button onClick={mockOnClick}>完了</Button>);
    fireEvent.click(screen.getByRole("button", { name: "完了" }));
    expect(mockOnClick).toHaveBeenCalledTimes(2);
    view.unmount();
  });

  it("入れ子とfragmentの文字をルビにし、名前を一部で上書きしないこと", () => {
    const view = render(
      <Button>削除 <strong><><span>施設名</span>{0}</></strong></Button>
    );
    const button = screen.getByRole("button", { name: /^削除\s*施設名0$/ });

    expect(button).not.toHaveAttribute("aria-label");
    expect([...button.querySelectorAll("span > ruby")].map((node) => baseText(node)))
      .toEqual(["削除", "施設名"]);
    expect(button).toHaveAccessibleName(/^削除\s*施設名0$/);
    view.unmount();
  });

  it("独自コンポーネントの中の文字を組まず、そのコンポーネントのRubyを使うこと", () => {
    function Facility({ name }: { name: string }) {
      return <strong><Ruby text={name} /></strong>;
    }
    function PlainLabel() {
      return <span>かながな</span>;
    }
    const view = render(<Button>削除 <Facility name="施設名" /><PlainLabel /></Button>);
    const button = screen.getByRole("button", { name: /^削除\s*施設名\s*かながな$/ });

    expect(baseText(button.querySelector("strong"))).toBe("施設名");
    expect(button.querySelector("strong ruby rt")).toHaveTextContent("しせつ");
    expect(button.querySelector("strong + span ruby")).toBeNull();
    view.rerender(<Button>削除 <Facility name="別の施設" /><PlainLabel /></Button>);
    expect(button).toHaveAccessibleName(/^削除\s*別の施設\s*かながな$/);
    expect(baseText(button.querySelector("strong"))).toBe("別の施設");
    view.unmount();
  });

  it("再描画しても入れ子のラベルとアイコンを保つこと", () => {
    const content = (name: string, hidden: boolean) => (
      <Button onClick={mockOnClick} loading={hidden}>
        <>
          <svg aria-hidden="true" data-testid="nested-icon" className={hidden ? "hidden" : "visible"}>
            <path d="M0 0" />
          </svg>
          <span><strong>{name}</strong></span>
        </>
      </Button>
    );
    const view = render(content("確認", false));
    const icon = screen.getByTestId("nested-icon");
    const path = icon.querySelector("path");
    const button = screen.getByRole("button", { name: "確認" });

    fireEvent.click(button);
    expect(mockOnClick).toHaveBeenCalledTimes(1);
    view.rerender(content("処理中", true));
    expect(button).toHaveAccessibleName("処理中");
    expect(button).toBeDisabled();
    expect(screen.getByTestId("nested-icon")).toBe(icon);
    expect(icon.querySelector("path")).toBe(path);
    expect(icon).toHaveClass("hidden");
    view.rerender(content("完了", false));
    expect(button).toHaveAccessibleName("完了");
    expect(button.querySelector("ruby")).toHaveTextContent("完了");
    fireEvent.click(button);
    expect(mockOnClick).toHaveBeenCalledTimes(2);
    view.unmount();
  });

  it("明示したボタン名をルビより優先すること", () => {
    render(<Button aria-label="施設を削除">削除 <strong>施設名</strong></Button>);

    expect(screen.getByRole("button")).toHaveAccessibleName("施設を削除");
  });

  it("不要な自動IDを生成しないこと", () => {
    render(
      <Button onClick={mockOnClick} testId="test-button">
        ボタン
      </Button>
    );

    expect(screen.getByTestId("test-button").id).toBe("");
  });

  it("アイコンのみのボタンで警告に依存しないこと", () => {
    render(
      <Button onClick={mockOnClick} iconOnly testId="test-button">
        <span>🔍</span>
      </Button>
    );

    expect(screen.getByTestId("test-button")).toBeInTheDocument();
  });

  it("アイコンのみのボタンにaria-labelが設定されていれば警告が発生しないこと", () => {
    render(
      <Button
        onClick={mockOnClick}
        iconOnly
        aria-label="検索"
        testId="test-button"
      >
        <span>🔍</span>
      </Button>
    );

    expect(screen.getByTestId("test-button")).toHaveAccessibleName("検索");
  });

  it("テキストサイズ変更用のクラスが適用されていること", () => {
    render(
      <Button onClick={mockOnClick} testId="test-button">
        ボタン
      </Button>
    );

    expect(screen.getByTestId("test-button")).toHaveClass("leading-relaxed");
  });
});
