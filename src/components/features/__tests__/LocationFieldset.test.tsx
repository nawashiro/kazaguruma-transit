import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import LocationFieldset from "../LocationFieldset";

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

describe("LocationFieldset", () => {
  it("グループの見出しを本文より大きい20pxで表示する", () => {
    render(<LocationFieldset label="目的地" testId="selected"><input aria-label="目的地" /></LocationFieldset>);

    const legend = screen.getByRole("group", { name: "目的地" }).querySelector("legend");
    expect(legend).toHaveClass("fieldset-legend", "text-xl");
    expect(legend).not.toHaveClass("text-base");
    expect(legend?.querySelector(".badge")).toBeNull();
  });

  it("段番号を見出しの一部として読み上げ、装飾だけに隠さない", () => {
    render(
      <LocationFieldset label="目的地" stepNumber={1} testId="selected">
        <input aria-label="目的地" />
      </LocationFieldset>,
    );

    const group = screen.getByRole("group", { name: "1 目的地" });
    const legend = group.querySelector("legend");
    expect(legend).not.toBeNull();
    const badge = legend?.querySelector(".badge");
    expect(badge).toHaveClass("badge", "badge-primary", "badge-md", "text-base");
    expect(baseText(badge ?? null)).toBe("1");
    expect(baseText(legend)).toBe("1 目的地");
    expect(
      legend?.querySelector('[aria-hidden="true"]:not(rt)'),
    ).toBeNull();
  });

  it("非同期の確定前に別グループへ移ったフォーカスを奪わない", () => {
    const view = (selectedLocation?: { lat: number; lng: number }) => <>
      <LocationFieldset label="目的地" testId="selected" selectedLocation={selectedLocation}>
        <input aria-label="目的地" />
      </LocationFieldset>
      <fieldset><legend>出発地</legend><input aria-label="出発地" /></fieldset>
    </>;
    const { rerender } = render(view());
    screen.getByRole("textbox", { name: "目的地" }).focus();
    const origin = screen.getByRole("textbox", { name: "出発地" });
    origin.focus();
    rerender(view({ lat: 35, lng: 139 }));
    expect(origin).toHaveFocus();
  });

  it("確定時に同じグループ内へ移ったフォーカスは確定住所へ引き継ぐ", () => {
    const children = <><input aria-label="目的地" /><button>施設を選ぶ</button></>;
    const { rerender } = render(<LocationFieldset label="目的地" testId="selected">{children}</LocationFieldset>);
    screen.getByRole("button", { name: "施設を選ぶ" }).focus();
    rerender(<LocationFieldset label="目的地" testId="selected" selectedLocation={{ lat: 35, lng: 139 }}>{children}</LocationFieldset>);
    expect(screen.getByTestId("selected")).toHaveFocus();
  });
  it("長い確定住所を省略せず折り返し、確定と再編集でフォーカスを維持する", () => {
    const address = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".repeat(8);
    const onEdit = jest.fn();
    const children = <input aria-label="目的地" />;
    const { rerender } = render(<LocationFieldset label="目的地" testId="selected" onEdit={onEdit}>{children}</LocationFieldset>);
    screen.getByRole("textbox", { name: "目的地" }).focus();
    rerender(<LocationFieldset label="目的地" testId="selected" onEdit={onEdit} selectedLocation={{ lat: 35, lng: 139, address }}>{children}</LocationFieldset>);
    const selected = screen.getByTestId("selected");
    expect(selected).toHaveTextContent(address);
    expect(selected).toHaveClass("min-w-0", "break-words");
    expect(selected).not.toHaveClass("truncate");
    expect(selected).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "なおす" }));
    expect(onEdit).toHaveBeenCalledTimes(1);
    rerender(<LocationFieldset label="目的地" testId="selected" onEdit={onEdit} selectedLocation={null}>{children}</LocationFieldset>);
    expect(screen.getByRole("textbox", { name: "目的地" })).toHaveFocus();
  });

  it("なおすはfieldsetの直接の格子項目にせず全幅へ引き伸ばさない", () => {
    render(<LocationFieldset label="目的地" testId="selected" onEdit={() => {}} selectedLocation={{ lat: 35, lng: 139 }}>
      <input aria-label="目的地" />
    </LocationFieldset>);
    const group = screen.getByRole("group", { name: "目的地" });
    const button = screen.getByRole("button", { name: "なおす" });
    expect(button).not.toHaveClass("w-full");
    expect(button.parentElement).not.toBe(group);
  });

  it("確定した地点が遠ければ警告を示し、距離の数値は出さない", () => {
    render(
      <LocationFieldset
        label="目的地"
        testId="selected"
        selectedLocation={{
          lat: 35.6865,
          lng: 139.7589,
          address: "皇居三の丸尚蔵館",
          walkMeters: 963,
        }}
      >
        <input aria-label="目的地" />
      </LocationFieldset>,
    );

    const confirmed = screen.getByTestId("selected");
    expect(confirmed).toHaveTextContent("皇居三の丸尚蔵館");
    expect(baseText(confirmed)).toContain("バス停から遠すぎ");
    expect(confirmed).not.toHaveTextContent("963m");
  });

  it("徒歩距離がなければ警告も示さない", () => {
    render(
      <LocationFieldset
        label="目的地"
        testId="selected"
        selectedLocation={{ lat: 35.694, lng: 139.753, address: "千代田区役所" }}
      >
        <input aria-label="目的地" />
      </LocationFieldset>,
    );

    const confirmed = screen.getByTestId("selected");
    expect(confirmed).toHaveTextContent("千代田区役所");
    expect(confirmed).not.toHaveTextContent(/\d+m/);
    expect(confirmed).not.toHaveTextContent("バス停から");
  });
});

describe("確定済み地点の警告", () => {
  function renderSelected(location: { lat: number; lng: number; address?: string; walkMeters?: number }, label = "目的地") {
    return render(
      <LocationFieldset label={label} testId="selected" onEdit={() => {}} selectedLocation={location}>
        <input aria-label={label} />
      </LocationFieldset>,
    );
  }

  it("遠すぎる地点にはバッジの直下に警告文を出す", () => {
    renderSelected({ lat: 35.6865, lng: 139.7589, address: "皇居三の丸尚蔵館", walkMeters: 963 });

    const confirmed = screen.getByTestId("selected");
    expect(baseText(confirmed)).toContain("バス停から遠すぎ");
    expect(baseText(confirmed)).toContain("ここから行くには遠すぎます！");
    expect(confirmed).not.toHaveTextContent("963m");
    expect(baseText(screen.getByRole("alert"))).toBe("ここから行くには遠すぎます！");
    expect(screen.getByRole("alert").querySelector("ruby")).not.toBeNull();
  });

  it("500mを超え750m以内の地点には警告文を出さない", () => {
    renderSelected({ lat: 35.6865, lng: 139.7589, address: "皇居三の丸尚蔵館", walkMeters: 537 });

    const confirmed = screen.getByTestId("selected");
    expect(baseText(confirmed)).toContain("バス停から遠い");
    expect(baseText(confirmed)).not.toContain("ここから行くには遠すぎます！");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("住所も徒歩距離も無い地点は範囲外として示し、遠さの警告は出さない", () => {
    renderSelected({ lat: 35.66, lng: 139.7 }, "出発地");

    const confirmed = screen.getByTestId("selected");
    expect(baseText(confirmed)).toContain("千代田区の範囲外");
    expect(baseText(confirmed)).toContain(
      "千代田区の外の地点は経路を検索できません。住所か建物名で地点を選び直してください。",
    );
    expect(baseText(confirmed)).not.toContain("バス停から");
    expect(baseText(screen.getByRole("alert"))).toContain(
      "千代田区の外の地点は経路を検索できません。",
    );
    expect(screen.getByRole("alert").querySelector("ruby")).not.toBeNull();
  });

  it("範囲外のバッジをルビ対象にする", () => {
    renderSelected({ lat: 35.66, lng: 139.7 }, "出発地");

    const badge = [...document.querySelectorAll<HTMLElement>(".badge")].find(
      (element) => baseText(element) === "千代田区の範囲外",
    );
    expect(badge).toBeDefined();
    expect(badge?.querySelector("ruby")).not.toBeNull();
  });

  it("緯度と経度を表示しない", () => {
    renderSelected({ lat: 35.661234, lng: 139.701234 }, "出発地");

    const confirmed = screen.getByTestId("selected");
    expect(confirmed).not.toHaveTextContent(/35\.661234/);
    expect(confirmed).not.toHaveTextContent(/139\.701234/);
    expect(confirmed).not.toHaveTextContent("緯度");
    expect(confirmed).not.toHaveTextContent("経度");
  });

  it("住所が無い地点は、その旨の文言を出さずバッジだけで示す", () => {
    renderSelected({ lat: 35.66, lng: 139.7 }, "出発地");

    const confirmed = screen.getByTestId("selected");
    expect(baseText(confirmed)).toContain("千代田区の範囲外");
    expect(confirmed).not.toHaveTextContent("住所を特定できません");
    expect(confirmed).not.toHaveTextContent("現在地");
  });
});
