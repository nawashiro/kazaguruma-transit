import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import "@testing-library/jest-dom";
import InputField from "../InputField";

type InputFieldPropsWithLabel = ComponentProps<typeof InputField> & {
  label: string;
};

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

describe("InputField", () => {
  const mockOnChange = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("明示的なラベルを入力欄に関連付ける", () => {
    const props: InputFieldPropsWithLabel = {
      value: "テスト値",
      onChange: mockOnChange,
      label: "テストラベル",
      testId: "test-input",
    };

    render(<InputField {...props} />);

    const input = screen.getByTestId("test-input");
    const label = screen.getByText("テストラベル", { selector: "label" });

    expect(input).toHaveValue("テスト値");
    expect(input.id).not.toBe("");
    expect(label).toHaveAttribute("for", input.id);
    expect(screen.getByLabelText("テストラベル")).toBe(input);
  });

  it("入力欄の外観をDaisyUIのinputスタイルに委任する", () => {
    render(
      <InputField value="" onChange={mockOnChange} testId="test-input" />
    );

    const input = screen.getByTestId("test-input");
    expect(input).toHaveClass("input");
    expect(input).not.toHaveClass(
      "outline",
      "border",
      "border-base-300",
      "hover:border-base-content/50"
    );
  });

  it("値が変更されたときにonChangeが呼ばれる", () => {
    render(
      <InputField value="テスト値" onChange={mockOnChange} testId="test-input" />
    );

    fireEvent.change(screen.getByTestId("test-input"), {
      target: { value: "新しい値" },
    });
    expect(mockOnChange).toHaveBeenCalledTimes(1);
  });

  it("必須フィールドにrequired属性とaria-required属性を設定する", () => {
    render(
      <InputField
        value=""
        onChange={mockOnChange}
        required
        testId="test-input"
      />
    );

    const input = screen.getByTestId("test-input");
    expect(input).toHaveAttribute("aria-required", "true");
    expect(input).toHaveAttribute("required");
  });

  it("プレースホルダーを表示する", () => {
    render(
      <InputField
        value=""
        onChange={mockOnChange}
        placeholder="テストプレースホルダー"
        testId="test-input"
      />
    );

    expect(screen.getByTestId("test-input")).toHaveAttribute(
      "placeholder",
      "テストプレースホルダー"
    );
  });

  it("エラー状態を表示する", () => {
    render(
      <InputField
        value=""
        onChange={mockOnChange}
        error="エラーメッセージ"
        testId="test-input"
      />
    );

    const input = screen.getByTestId("test-input");
    const alert = screen.getByRole("alert");
    expect(screen.getByText("エラーメッセージ")).toBeInTheDocument();
    expect(alert).toHaveClass("text-base-content");
    expect(alert.querySelector("svg")).toBeInTheDocument();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(alert).toHaveTextContent("エラーメッセージ");
  });

  it("エラー文の日本語にルビを組む", () => {
    render(
      <InputField
        value=""
        onChange={mockOnChange}
        error="目的地を確定してください"
        testId="test-input"
      />
    );

    expect(screen.getByRole("alert").querySelector("ruby")).not.toBeNull();
  });

  it("説明文をp要素として出力し、エラーとともにaria-describedbyで参照する", () => {
    render(
      <InputField
        value=""
        onChange={mockOnChange}
        description="入力の説明テキスト"
        error="エラーメッセージ"
        testId="test-input"
      />
    );

    const input = screen.getByTestId("test-input");
    const description =
      input.closest(".form-control")?.querySelector("p") ?? null;
    const error = screen.getByRole("alert");
    const describedByIds =
      input.getAttribute("aria-describedby")?.split(/\s+/) ?? [];

    expect(description).not.toBeNull();
    expect(description?.tagName).toBe("P");
    expect(baseText(description)).toBe("入力の説明テキスト");
    expect(describedByIds).toHaveLength(2);
    describedByIds.forEach((id) => {
      expect(id).not.toBe("");
      expect(document.getElementById(id)).not.toBeNull();
    });
    expect(describedByIds).toContain(description?.id);
    expect(describedByIds).toContain(error.id);
  });

  it("無効状態を表示する", () => {
    render(
      <InputField
        value=""
        onChange={mockOnChange}
        disabled
        testId="test-input"
      />
    );

    const input = screen.getByTestId("test-input");
    expect(input).toBeDisabled();
    expect(input).not.toHaveClass("opacity-70");
    expect(input).toHaveClass("cursor-not-allowed");
  });

  it("タッチターゲットとテキストサイズ用のクラスを設定する", () => {
    render(
      <InputField value="" onChange={mockOnChange} testId="test-input" />
    );

    expect(screen.getByTestId("test-input")).toHaveClass(
      "min-h-[44px]",
      "leading-relaxed"
    );
  });

  it("name属性とmaxLength属性を設定する", () => {
    render(
      <InputField
        value=""
        onChange={mockOnChange}
        name="test-name"
        maxLength={50}
        testId="test-input"
      />
    );

    const input = screen.getByTestId("test-input");
    expect(input).toHaveAttribute("name", "test-name");
    expect(input).toHaveAttribute("maxLength", "50");
  });

  it("public field semantics keep native required input, label, and resolved descriptions together", () => {
    render(
      <InputField
        value=""
        onChange={mockOnChange}
        label="公開ラベル"
        description="公開説明"
        error="公開エラー"
        required
        testId="test-input"
      />,
    );

    const input = screen.getByTestId("test-input");
    const label = screen.getByText("公開ラベル", { selector: "label" });
    const description =
      input.closest(".form-control")?.querySelector("p") ?? null;
    const describedByIds = input.getAttribute("aria-describedby")?.split(/\s+/) ?? [];

    expect(input.tagName).toBe("INPUT");
    expect(input).toBeRequired();
    expect(label).toHaveAttribute("for", input.id);
    expect(describedByIds).toHaveLength(2);
    describedByIds.forEach((id) => {
      expect(id.trim()).not.toBe("");
      expect(document.getElementById(id)).not.toBeNull();
    });
    expect(baseText(description)).toBe("公開説明");
    expect(describedByIds).toContain(description?.id);
    expect(describedByIds).toContain(screen.getByRole("alert").id);
  });
});

describe("自動補完の指定", () => {
  it("autoCompleteを入力要素へそのまま渡す", () => {
    render(
      <InputField value="" onChange={jest.fn()} autoComplete="off" testId="test-input" />
    );

    expect(screen.getByTestId("test-input")).toHaveAttribute("autocomplete", "off");
  });

  it("指定がなければ従来の値を使う", () => {
    render(<InputField value="" onChange={jest.fn()} testId="test-input" />);

    expect(screen.getByTestId("test-input")).toHaveAttribute("autocomplete", "true");
  });
});
