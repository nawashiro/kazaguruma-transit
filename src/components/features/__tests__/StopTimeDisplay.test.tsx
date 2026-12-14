import { render, screen } from "@testing-library/react";
import StopTimeDisplay from "../StopTimeDisplay";

it("時刻をテーマ本文色と背景色の組み合わせで表示する", () => {
  render(<StopTimeDisplay stopName="千代田区役所" time="09時57分" dateTime="09:57:00" />);
  const time = screen.getByText("09時57分").closest("time")!;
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

it("名前と住所をルビ対象にする", () => {
  render(
    <StopTimeDisplay
      stopName="千代田区役所"
      address="千代田区九段南1丁目2番"
      time="09時57分"
    />,
  );

  expect(screen.getByText("千代田区役所")).toHaveClass("ruby-text");
  expect(screen.getByText(/千代田区九段南1丁目2番/u)).toHaveClass("ruby-text");
});

it("rubyStopNameがfalseのときは名前だけをルビ対象から外す", () => {
  render(
    <StopTimeDisplay
      stopName="神田警察署"
      address="千代田区神田錦町三丁目10番"
      time="09時57分"
      rubyStopName={false}
    />,
  );

  expect(screen.getByText("神田警察署")).not.toHaveClass("ruby-text");
  expect(screen.getByText(/千代田区神田錦町三丁目10番/u)).toHaveClass("ruby-text");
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
  expect(screen.getByText("09時57分").closest("time")).toHaveClass("shrink-0");
  expect(label?.parentElement).toHaveClass("text-base");
});

it("時刻を行の右端に置く", () => {
  render(<StopTimeDisplay stopName="千代田区役所" time="09時57分" />);

  const row = screen.getByText("千代田区役所").closest(".flex");
  if (!(row instanceof HTMLElement)) {
    throw new Error("expected the row");
  }
  const time = screen.getByText("09時57分").closest("time")!;

  expect(row).toHaveClass("w-full", "justify-between");
  expect(row.lastElementChild).toBe(time);
  expect(screen.getByText("千代田区役所").closest("div")).toHaveClass("flex-1");
});
