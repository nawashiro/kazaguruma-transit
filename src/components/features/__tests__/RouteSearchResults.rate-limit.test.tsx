import { render, screen } from "@testing-library/react";
import RouteSearchResults from "../RouteSearchResults";

jest.mock("../RouteResultActions", () => function Actions() { return null; });

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

it("サーバー検索エラーを静的に通知して再取得せず入力画面へ戻せる", () => {
  global.fetch = jest.fn();
  const { container } = render(<RouteSearchResults result={{ status: "error", message: "経路検索に失敗しました" }} />);
  expect(baseText(screen.getByRole("alert"))).toContain("経路検索に失敗しました");
  expect(container.querySelector(".card")).toBeNull();
  expect(global.fetch).not.toHaveBeenCalled();
});
