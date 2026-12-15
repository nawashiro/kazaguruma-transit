import { fireEvent, render, screen } from "@testing-library/react";
import { DiscussionReadStatus } from "@/components/discussion/DiscussionReadStatus";

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

describe("DiscussionReadStatus", () => {
  it("announces loading without showing a not-found message", () => {
    render(<DiscussionReadStatus isLoading completionReason={null} hasData={false} />);
    const status = screen.getByRole("status");
    expect(baseText(status)).toContain("会話データを読み込み中");
    const message = status.querySelector<HTMLElement>(":scope > p");
    expect(message).not.toBeNull();
    if (!message) throw new Error("loading message paragraph was not rendered");
    expect(baseText(message)).toContain("会話データを読み込み中");
    expect(message.querySelector("ruby")).not.toBeNull();
    expect(baseText(document.body)).not.toContain("会話が見つかりません");
  });

  it("announces partial reads and reloads", () => {
    const onReload = jest.fn();
    render(<DiscussionReadStatus isLoading={false} completionReason="idle-timeout" hasData onReload={onReload} />);
    const status = screen.getByRole("status");
    expect(baseText(status)).toContain("表示内容は暫定です");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveClass(
      "alert",
      "alert-warning",
      "alert-soft",
      "text-base-content!",
    );
    fireEvent.click(screen.getByRole("button", { name: "再読み込み" }));
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it("announces unavailable reads", () => {
    render(<DiscussionReadStatus isLoading={false} completionReason="hard-timeout" hasData={false} />);
    const status = screen.getByRole("status");
    expect(baseText(status)).toContain("取得できませんでした");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveClass(
      "alert",
      "alert-warning",
      "alert-soft",
      "text-base-content!",
    );
  });

  it("announces an unknown approval state and labels its retry action", () => {
    render(<DiscussionReadStatus isLoading={false} completionReason="idle-timeout" hasData approvalState="unknown" onReload={jest.fn()} />);
    const status = screen.getByRole("status");
    expect(baseText(status)).toContain("承認情報を確認中");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveClass(
      "alert",
      "alert-warning",
      "alert-soft",
      "text-base-content!",
    );
    expect(screen.getByRole("button", { name: "承認情報を再確認" })).toBeInTheDocument();
  });
});
