import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { DiscussionRoleCard } from "../DiscussionRoleCard";

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

function statusBody(status: HTMLElement): HTMLElement {
  expect(status.children).toHaveLength(1);
  const body = status.firstElementChild;
  if (!(body instanceof HTMLElement)) {
    throw new Error("expected a single body element");
  }
  return body;
}

function headingRow(status: HTMLElement, title: string): HTMLElement {
  const row = [...status.querySelectorAll("p")].find(
    (candidate) => baseText(candidate) === title,
  );
  if (!(row instanceof HTMLElement)) {
    throw new Error(`heading row for ${title} was not found`);
  }
  return row;
}

describe("DiscussionRoleCard", () => {
  it("shows only user permissions for users", () => {
    render(<DiscussionRoleCard role="user" />);

    const status = screen.getByRole("status");
    expect(status).toHaveClass(
      "alert",
      "alert-soft",
      "text-base-content!",
      "role-guidance",
    );
    const body = statusBody(status);
    expect(body).toHaveClass("min-w-0", "break-words");
    const heading = headingRow(status, "あなたはユーザーです。");
    expect(heading).toHaveClass("flex", "items-start", "gap-2", "font-semibold");
    const icon = heading.querySelector('svg[aria-hidden="true"]');
    expect(icon).toBeInTheDocument();
    expect(icon).toHaveClass("shrink-0");
    expect([...status.children].some((child) => child.tagName === "SVG")).toBe(
      false,
    );
    expect(baseText(status)).toContain("あなたはユーザーです。");
    expect(baseText(status)).toContain("ユーザーとして、会話に参加できます。");
    expect(baseText(status)).not.toContain("管理人として、モデレーターを指名できます。");
  });

  it("shows moderator permissions for moderators", () => {
    render(<DiscussionRoleCard role="moderator" />);

    const status = screen.getByRole("status");
    statusBody(status);
    expect(
      headingRow(status, "あなたはモデレーターです。").querySelector(
        'svg[aria-hidden="true"]',
      ),
    ).toBeInTheDocument();
    expect(baseText(status)).toContain("あなたはモデレーターです。");
    expect(baseText(status)).toContain("モデレーターとして、会話の掲載申請を承認できます。");
    expect(baseText(status)).not.toContain("管理人として、モデレーターを指名できます。");
  });

  it("shows all permissions for administrators", () => {
    render(<DiscussionRoleCard role="admin" />);

    const status = screen.getByRole("status");
    statusBody(status);
    expect(
      headingRow(status, "あなたは管理人です。").querySelector(
        'svg[aria-hidden="true"]',
      ),
    ).toBeInTheDocument();
    expect(baseText(status)).toContain("あなたは管理人です。");
    expect(baseText(status)).toContain("管理人として、モデレーターを指名できます。");
  });
});
