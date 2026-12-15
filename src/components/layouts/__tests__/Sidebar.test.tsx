import { fireEvent, render, screen, within } from "@testing-library/react";
import Sidebar from "../Sidebar";

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

describe("Sidebar", () => {
  const getSidebarNavigation = () =>
    screen.getByRole("navigation", { name: "サイトナビゲーション" });

  it("サイトナビゲーションという名前のnavランドマークを公開すること", () => {
    render(<Sidebar toggleSidebar={jest.fn()} koFiUsername="nawashiro" />);

    expect(getSidebarNavigation()).toBeInTheDocument();
  });

  it("nav内でmenuとmenuitemのARIAロールを公開しないこと", () => {
    render(<Sidebar toggleSidebar={jest.fn()} koFiUsername="nawashiro" />);

    const navigation = getSidebarNavigation();
    const navigationQueries = within(navigation);

    expect(navigationQueries.queryByRole("menu")).not.toBeInTheDocument();
    expect(navigationQueries.queryByRole("menuitem")).not.toBeInTheDocument();
  });

  it("nav内のすべてのulがliを直接の子要素に持つこと", () => {
    render(<Sidebar toggleSidebar={jest.fn()} koFiUsername="nawashiro" />);

    const navigation = getSidebarNavigation();
    const lists = navigation.querySelectorAll("ul");

    expect(lists.length).toBeGreaterThan(0);

    lists.forEach((list) => {
      expect(Array.from(list.children).every((child) => child.tagName === "LI")).toBe(
        true,
      );
    });
  });

  it("ホームをネイティブなリンクとして公開し、クリックでSidebarを閉じること", () => {
    const toggleSidebar = jest.fn();
    render(<Sidebar toggleSidebar={toggleSidebar} koFiUsername="nawashiro" />);

    const homeLink = within(getSidebarNavigation()).getByRole("link", {
      name: "ホーム",
    });

    expect(homeLink.tagName).toBe("A");
    expect(homeLink).toHaveAttribute("href", "/");
    expect(homeLink.getAttribute("href")).toBeTruthy();

    fireEvent.click(homeLink);

    expect(toggleSidebar).toHaveBeenCalledTimes(1);
  });

  it("メニューのリンク直下にラベルの文字を直接置かないこと", () => {
    render(<Sidebar toggleSidebar={jest.fn()} koFiUsername="nawashiro" />);

    const links = [
      ...getSidebarNavigation().querySelectorAll("ul > li > a"),
    ];

    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      const labelNodes = [...link.childNodes].filter(
        (node) =>
          !(node instanceof SVGElement) &&
          (node.textContent ?? "").trim().length > 0,
      );
      expect(labelNodes).toHaveLength(1);
    }
  });

  it("サイトマップへの導線を表示しないこと", () => {
    render(<Sidebar toggleSidebar={jest.fn()} koFiUsername="nawashiro" />);

    expect(
      within(getSidebarNavigation()).queryByRole("link", { name: "サイトマップ" }),
    ).not.toBeInTheDocument();
  });

  it("FUNDING.ymlのユーザー名を開発者支援ページへのnative linkに使用すること", () => {
    render(<Sidebar toggleSidebar={jest.fn()} koFiUsername="example" />);

    expect(
      within(getSidebarNavigation()).getByRole("link", {
        name: "開発者を支援する",
      }),
    ).toHaveAttribute("href", "https://ko-fi.com/example/");
  });

  it("更新情報をGitHub Releasesへのnative linkにすること", () => {
    render(<Sidebar toggleSidebar={jest.fn()} koFiUsername={null} />);

    expect(
      within(getSidebarNavigation()).getByRole("link", { name: "更新情報" }),
    ).toHaveAttribute(
      "href",
      "https://github.com/nawashiro/kazaguruma-transit/releases",
    );
  });

  it("FUNDING.ymlにko_fiがなければ開発者支援ページを表示しないこと", () => {
    render(<Sidebar toggleSidebar={jest.fn()} koFiUsername={null} />);

    expect(
      within(getSidebarNavigation()).queryByRole("link", {
        name: "開発者を支援する",
      }),
    ).not.toBeInTheDocument();
  });

  it("DaisyUI menu gridの各項目を単一のlabel wrapperで構成すること", () => {
    render(<Sidebar toggleSidebar={jest.fn()} koFiUsername="nawashiro" />);

    const navigation = getSidebarNavigation();
    const items = navigation.querySelectorAll(
      ".menu li > a, .menu li > details > summary",
    );
    expect(items).toHaveLength(12);

    const expectedLabels = [
      "使う",
      "ホーム",
      "場所をさがす",
      "意見交換",
      "使い方やサイト情報",
      "はじめての方へ",
      "サイトの使い方",
      "受賞について",
      "ライセンス",
      "更新情報",
      "設定",
      "開発者を支援する",
    ];
    const expectedWrapperCounts = [1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1];
    const normalizedItemLabels = Array.from(items).map((item) =>
      baseText(item).replace(/\s+/g, "").trim(),
    );
    expect(normalizedItemLabels).toEqual(expectedLabels);

    expect(navigation.querySelectorAll(".ruby-text")).toHaveLength(0);

    items.forEach((item, index) => {
      const wrappers = item.querySelectorAll(":scope > span");
      expect(wrappers).toHaveLength(expectedWrapperCounts[index]);
      const wrapper = wrappers[0];
      if (wrapper) {
        expect(baseText(wrapper)).toBe(expectedLabels[index]);
        expect(wrapper.querySelector("svg")).toBeNull();
        expect(wrapper.querySelector("ruby")).not.toBeNull();
      }
      expect(item.querySelectorAll("svg")).toHaveLength(1);
      expect(item).not.toHaveClass("gap-0");
    });

    const summaries = getSidebarNavigation().querySelectorAll(
      ".menu li > details > summary",
    );
    expect(summaries).toHaveLength(2);
    summaries.forEach((summary) => {
      expect(summary.parentElement?.tagName).toBe("DETAILS");
    });
  });
});
