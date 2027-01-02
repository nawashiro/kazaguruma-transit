import { render, screen } from "@testing-library/react";
import StopTimeDisplay from "../StopTimeDisplay";

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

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
  expect(baseText(label)).toBe("千代田区役所 千代田区九段南1丁目2番");
});

it("名前だけをルビ対象にし、住所は素の文字にする", () => {
  render(
    <StopTimeDisplay
      stopName="千代田区役所"
      address="千代田区九段南1丁目2番"
      time="09時57分"
    />,
  );

  const label = document.querySelector(".break-words")!;
  const name = label.querySelector<HTMLElement>(".break-words");
  const address = name?.nextElementSibling ?? null;
  expect(baseText(name)).toBe("千代田区役所");
  expect(name?.querySelector("ruby")).not.toBeNull();
  expect(baseText(address)).toBe(" 千代田区九段南1丁目2番");
  expect(address?.querySelector("ruby")).toBeNull();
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

  const label = document.querySelector(".break-words")!;
  const name = label.querySelector<HTMLElement>(".break-words");
  const address = name?.nextElementSibling ?? null;
  expect(baseText(name)).toBe("神田警察署");
  expect(name?.querySelector("ruby")).toBeNull();
  expect(baseText(address)).toBe(" 千代田区神田錦町三丁目10番");
  expect(address?.querySelector("ruby")).toBeNull();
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
    screen.getByRole("link", { name: /出発地\s*千代田区麹町1丁目3番/u }),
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

  const time = screen.getByText("09時57分").closest("time")!;
  const row = time.parentElement!;
  const leftColumn = row.firstElementChild as HTMLElement;
  const place = leftColumn.firstElementChild as HTMLElement;

  expect(leftColumn).toHaveClass("min-w-0", "flex-1", "flex", "flex-col", "gap-1");
  expect(place).toHaveClass("break-words", "font-bold");
  expect(place.querySelector(".break-words")).not.toBeNull();
  expect(time).toHaveClass("shrink-0");
  expect(row).toHaveClass("text-base");
});

it("時刻を行の右端に置く", () => {
  render(<StopTimeDisplay stopName="千代田区役所" time="09時57分" />);

  const time = screen.getByText("09時57分").closest("time")!;
  const row = time.parentElement!;

  expect(row).toHaveClass("w-full", "justify-between");
  expect(row.lastElementChild).toBe(time);
  expect(row.firstElementChild).toHaveClass("flex-1");
});

it("地点の下に添える内容を同じ左列へ置き、時刻は行の右端に保つ", () => {
  render(
    <StopTimeDisplay
      stopName="千代田区役所"
      time="09時57分"
      dateTime="09:57:00"
      href="https://www.google.com/maps?q=35,139"
    >
      <a href="#route-toilet-origin">トイレ</a>
    </StopTimeDisplay>,
  );

  const placeLink = screen.getByRole("link", { name: /千代田区役所/u });
  const toiletLink = screen.getByRole("link", { name: "トイレ" });
  const leftColumn = placeLink.closest(".flex-1");
  const time = screen.getByText("09時57分").closest("time")!;

  expect(leftColumn).not.toBeNull();
  expect(leftColumn).toHaveClass("flex", "flex-col", "gap-1");
  expect(leftColumn).toContainElement(toiletLink);
  expect(placeLink).not.toContainElement(toiletLink);
  expect(leftColumn?.lastElementChild).toBe(toiletLink.closest(".font-normal"));
  expect(leftColumn?.parentElement?.lastElementChild).toBe(time);
});
