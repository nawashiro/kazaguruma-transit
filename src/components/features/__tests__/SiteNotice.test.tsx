import { render, screen, within } from "@testing-library/react";
import SiteNotice from "../SiteNotice";

function notice() {
  return screen.getByTestId("site-notice");
}

function noticeLines() {
  return within(notice()).getAllByRole("paragraph");
}

describe("SiteNotice", () => {
  it("4行の注意書きをこの順に表示し、各行に文がある", () => {
    render(<SiteNotice />);

    const lines = noticeLines();
    expect(lines).toHaveLength(4);
    for (const line of lines) {
      expect(line.textContent?.trim()).not.toBe("");
    }
  });

  it("データの出所を新しいタブで開くリンクとして3行目に置く", () => {
    render(<SiteNotice />);

    const link = within(noticeLines()[2]).getByRole("link");
    expect(link).toHaveAttribute("href", "https://www.odpt.org/");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
    expect(link).toHaveTextContent(/\S/);
  });

  it("問い合わせ先をメールへのリンクとして4行目に置く", () => {
    render(<SiteNotice />);

    const link = within(noticeLines()[3]).getByRole("link");
    expect(link).toHaveAttribute("href", "mailto:qmwrbiyfk@mozmail.com");
    expect(link).not.toHaveAttribute("target");
    expect(link).toHaveTextContent(/\S/);
  });
});
