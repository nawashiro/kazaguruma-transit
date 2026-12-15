import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { DiscussionRoleCard } from "../DiscussionRoleCard";

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

describe("DiscussionRoleCard", () => {
  it("shows only user permissions for users", () => {
    render(<DiscussionRoleCard role="user" />);

    const status = screen.getByRole("status");
    expect(status).toHaveClass("alert", "alert-soft", "text-base-content!");
    expect(status.querySelector('svg[aria-hidden="true"]')).toBeInTheDocument();
    expect(baseText(status)).toContain("あなたはユーザーです。");
    expect(baseText(status)).toContain("ユーザーとして、会話に参加できます。");
    expect(baseText(status)).not.toContain("管理人として、モデレーターを指名できます。");
  });

  it("shows moderator permissions for moderators", () => {
    render(<DiscussionRoleCard role="moderator" />);

    const status = screen.getByRole("status");
    expect(baseText(status)).toContain("あなたはモデレーターです。");
    expect(baseText(status)).toContain("モデレーターとして、会話の掲載申請を承認できます。");
    expect(baseText(status)).not.toContain("管理人として、モデレーターを指名できます。");
  });

  it("shows all permissions for administrators", () => {
    render(<DiscussionRoleCard role="admin" />);

    const status = screen.getByRole("status");
    expect(baseText(status)).toContain("あなたは管理人です。");
    expect(baseText(status)).toContain("管理人として、モデレーターを指名できます。");
  });
});
