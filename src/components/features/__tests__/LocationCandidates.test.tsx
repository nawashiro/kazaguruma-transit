import { fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import LocationCandidates from "../LocationCandidates";

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

function badgeLabels(root: Element): string[] {
  return [...root.querySelectorAll<HTMLElement>(".badge")].map((badge) =>
    baseText(badge),
  );
}

const candidates = [
  { name: "神田駅", address: "千代田区鍛冶町二丁目6番", lat: 35.68, lng: 139.76, kind: "station" },
  { name: "千代田区役所", address: "千代田区九段南一丁目2番", lat: 35.694, lng: 139.753, kind: "public" },
];

describe("LocationCandidates", () => {
  it("見出しと件数を画面に表示せず、一覧は地点の候補として名前を持つ", () => {
    render(<LocationCandidates candidates={candidates} label="目的地" onSelect={jest.fn()} />);

    const list = screen.getByRole("list", { name: "目的地の候補" });
    expect(within(list).getAllByRole("button")).toHaveLength(2);
    expect(screen.queryByText("目的地の候補から選ぶ")).not.toBeInTheDocument();
    expect(screen.getByText("2件の候補があります")).toHaveClass("sr-only");
  });

  it("件数は非表示のまま読み上げる", () => {
    render(<LocationCandidates candidates={candidates} label="出発地" onSelect={jest.fn()} />);

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("2件の候補があります");
    expect(status).toHaveClass("sr-only");
  });

  it("候補が空なら一覧も通知も描画しない", () => {
    const { container } = render(<LocationCandidates candidates={[]} label="目的地" onSelect={jest.fn()} />);

    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("候補の名前と住所にルビを付けない", () => {
    render(<LocationCandidates candidates={candidates} label="目的地" onSelect={jest.fn()} />);

    const button = screen.getByRole("button", { name: /千代田区役所/ });
    const name = button.querySelector<HTMLElement>(".font-bold");
    const address = name?.nextElementSibling ?? null;
    expect(baseText(name)).toBe("千代田区役所");
    expect(name?.querySelector("ruby")).toBeNull();
    expect(baseText(address)).toBe("千代田区九段南一丁目2番");
    expect(address?.querySelector("ruby")).toBeNull();
  });

  it("住所を名前とする候補にもルビを付けない", () => {
    render(
      <LocationCandidates
        candidates={[
          {
            name: "千代田区神田錦町三丁目10番",
            address: "千代田区神田錦町三丁目10番",
            lat: 35.69,
            lng: 139.76,
            kind: "address",
          },
        ]}
        label="目的地"
        onSelect={jest.fn()}
      />,
    );

    const button = screen.getByRole("button", { name: /千代田区神田錦町三丁目10番/ });
    const name = button.querySelector<HTMLElement>(".font-bold");
    expect(baseText(name)).toBe("千代田区神田錦町三丁目10番");
    expect(name?.querySelector("ruby")).toBeNull();
    expect(button.querySelector("ruby")).toBeNull();
  });

  it("各候補をポインターで押せる場所として示す", () => {
    render(<LocationCandidates candidates={candidates} label="目的地" onSelect={jest.fn()} />);

    within(screen.getByRole("list", { name: "目的地の候補" })).getAllByRole("button").forEach((button) => {
      expect(button).toHaveClass("cursor-pointer", "hover:bg-base-100", "min-h-[44px]");
      expect(button).not.toHaveClass("hover:bg-base-200");
    });
  });

  it("選んだ候補だけを通知する", () => {
    const onSelect = jest.fn();
    render(<LocationCandidates candidates={candidates} label="目的地" onSelect={onSelect} />);

    fireEvent.click(screen.getByRole("button", { name: /千代田区役所/ }));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(candidates[1]);
  });

  it("遠い候補にだけ警告を付け、距離の数値は出さない", () => {
    render(
      <LocationCandidates
        candidates={[
          { ...candidates[0], walkMeters: 450 },
          { ...candidates[1], walkMeters: 537 },
        ]}
        label="目的地"
        onSelect={jest.fn()}
      />,
    );

    const list = screen.getByRole("list", { name: "目的地の候補" });
    expect(within(list).queryByText(/\d+m$/)).not.toBeInTheDocument();
    expect(badgeLabels(list)).toEqual(["バス停から遠い"]);
  });

  it("750mを超える候補もボタンとして残し、押しても確定しない", () => {
    const onSelect = jest.fn();
    render(
      <LocationCandidates
        candidates={[
          { ...candidates[0], walkMeters: 537 },
          { ...candidates[1], walkMeters: 939 },
        ]}
        label="目的地"
        onSelect={onSelect}
      />,
    );

    const list = screen.getByRole("list", { name: "目的地の候補" });
    const buttons = within(list).getAllByRole("button");
    expect(buttons).toHaveLength(2);

    const unavailable = buttons[1];
    expect(unavailable).toHaveAccessibleName(/千代田区役所/);
    expect(unavailable).toHaveAttribute("aria-disabled", "true");
    expect(unavailable).toHaveClass("bg-base-300", "border-dashed");

    fireEvent.click(unavailable);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("遠すぎる候補は名前を汚さず、理由を説明文として読ませる", () => {
    render(
      <LocationCandidates
        candidates={[{ ...candidates[1], walkMeters: 939 }]}
        label="目的地"
        onSelect={jest.fn()}
      />,
    );

    const button = screen.getByRole("button", { name: /千代田区役所/ });
    expect(button).toHaveAccessibleName(/千代田区役所\s*千代田区九段南一丁目2番/u);
    expect(button).toHaveAccessibleDescription(
      "バス停から遠すぎるため、この地点は選べません。",
    );
    const warning = [...button.querySelectorAll<HTMLElement>(".badge")].find(
      (badge) => baseText(badge) === "バス停から遠すぎ",
    );
    expect(warning?.closest("[aria-hidden]")).not.toBeNull();
  });

  it("徒歩距離の段階を丸・三角・バツの形で示し、色に頼らせない", () => {
    const { container } = render(
      <LocationCandidates
        candidates={[
          { ...candidates[0], walkMeters: 450 },
          { ...candidates[0], name: "遠い施設", walkMeters: 537 },
          { ...candidates[1], walkMeters: 939 },
        ]}
        label="目的地"
        onSelect={jest.fn()}
      />,
    );

    const icons = [...container.querySelectorAll("svg.lucide")];
    expect(icons).toHaveLength(3);
    expect(icons[0].getAttribute("class")).toContain("lucide-circle");
    expect(icons[1].getAttribute("class")).toContain("lucide-triangle");
    expect(icons[2].getAttribute("class")).toContain("lucide-x");
    icons.forEach((icon) => expect(icon).toHaveAttribute("aria-hidden", "true"));
  });

  it("徒歩距離のない候補は警告を出さずに選べる", () => {
    const onSelect = jest.fn();
    render(<LocationCandidates candidates={candidates} label="目的地" onSelect={onSelect} />);

    expect(screen.queryByText(/バス停から/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /神田駅/ }));
    expect(onSelect).toHaveBeenCalledWith(candidates[0]);
  });
});
