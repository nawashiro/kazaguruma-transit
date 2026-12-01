import { render, screen } from "@testing-library/react";
import StopTimeDisplay, { ROUTE_ROW_WIDTH_CLASS } from "../StopTimeDisplay";

it("時刻をテーマ本文色と背景色の組み合わせで表示する", () => {
  render(<StopTimeDisplay stopName="千代田区役所" time="09時57分" dateTime="09:57:00" />);
  const time = screen.getByText("09時57分");
  expect(time.tagName).toBe("TIME");
  expect(time).toHaveAttribute("datetime", "09:57:00");
  expect(time).toHaveClass("bg-base-200", "text-base-content");
  expect(time).not.toHaveClass("badge-secondary");
});

it("住所を主表示の隣に並べる", () => {
  render(
    <StopTimeDisplay
      stopName="千代田区役所"
      address="千代田区九段南1丁目2番"
      time="09時57分"
    />,
  );

  const label = document.querySelector(".break-words");
  expect(label).toHaveTextContent("千代田区役所 千代田区九段南1丁目2番");
});

it("役割の語を画面に表示せず、地点表記の読み上げ名にだけ加える", () => {
  render(
    <StopTimeDisplay
      stopName="千代田区麹町1丁目3番"
      roleLabel="出発地"
      href="https://www.google.com/maps?q=35,139"
      time="09時24分"
    />,
  );

  const hidden = document.querySelector(".sr-only");
  expect(hidden).toHaveTextContent("出発地");
  expect(
    screen.getByRole("link", { name: "出発地 千代田区麹町1丁目3番" }),
  ).toHaveAttribute("href", "https://www.google.com/maps?q=35,139");
});

it("地点表記を折り返し、時刻は折り返さない", () => {
  render(
    <StopTimeDisplay
      stopName="千代田区役所"
      address="千代田区九段南1丁目2番"
      time="09時57分"
    />,
  );

  const label = document.querySelector(".break-words");
  expect(label).toHaveClass("min-w-0", "flex-1");
  expect(label?.firstElementChild ?? label).toHaveClass("break-words");
  expect(screen.getByText("09時57分")).toHaveClass("shrink-0");
  expect(label?.parentElement).toHaveClass("text-base");
});

it("広い画面では行の右端を写真の右端に揃え、幅は写真より狭くする", () => {
  render(<StopTimeDisplay stopName="千代田区役所" time="09時57分" />);

  const row = screen.getByText("千代田区役所").closest(".flex");
  if (!(row instanceof HTMLElement)) {
    throw new Error("expected the row");
  }

  expect(row).toHaveClass("w-full", "justify-between");
  expect(row).toHaveClass(ROUTE_ROW_WIDTH_CLASS);
  expect(row).not.toHaveClass("sm:w-2/3", "sm:w-72");
  expect(screen.getByText("千代田区役所").closest("div")).toHaveClass("flex-1");
});
