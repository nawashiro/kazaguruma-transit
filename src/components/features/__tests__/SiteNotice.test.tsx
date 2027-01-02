import { render, screen, within } from "@testing-library/react";
import SiteNotice from "../SiteNotice";

function notice() {
  return screen.getByTestId("site-notice");
}

function noticeLines() {
  return within(notice())
    .getAllByRole("paragraph")
    .filter(
      (paragraph) =>
        within(paragraph).queryByRole("link", {
          name: "最新の運行情報はこちら【千代田区公式】",
        }) === null,
    );
}

describe("SiteNotice", () => {
  it("カードの先頭に運行情報リンクを置き、その下に4行の注意書きを並べる", () => {
    render(<SiteNotice />);

    const card = notice();
    expect(card).toHaveClass("card", "card-border");
    expect(card.querySelector(".card-body")).not.toBeNull();
    const link = within(card).getByRole("link", {
      name: "最新の運行情報はこちら【千代田区公式】",
    });
    expect(link).toHaveAttribute("href", "https://kazaguruma.bus-go.com/sp/sp-busgo.php");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");

    const lines = noticeLines();
    expect(lines).toHaveLength(4);
    expect(
      link.compareDocumentPosition(lines[0]) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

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
