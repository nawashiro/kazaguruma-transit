import type { ReactNode } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { LocationWithArea } from "@/lib/location/location-page-data";
import SidebarLayout from "../SidebarLayout";

const mockLoadLocationPageData = jest.fn();

const locationDetailFixture: LocationWithArea = {
  id: "urn:uuid:00000000-0000-4000-8000-000000000072",
  name: "千代田区役所",
  lat: 35.694,
  lng: 139.753,
  area: "神田",
  relatedPages: [],
  osmElement: { type: "node", id: 72 },
  wheelchair: "yes",
  osmEditUrl: "https://www.openstreetmap.org/edit?node=72",
};

jest.mock("@/lib/location/location-page-data", () => ({
  loadLocationPageData: mockLoadLocationPageData,
}));

type LocationDetailPage = (props: {
  params: Promise<{ id: string }>;
}) => ReactNode | Promise<ReactNode>;

function getLocationDetailPage(): LocationDetailPage {
  // Load after the loader spy is initialized so the real route observes it.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const loaded: unknown = require("@/app/locations/location-detail/[id]/page");
  if (typeof loaded !== "object" || loaded === null) {
    throw new Error("location detail page module did not export an object");
  }

  const page = (loaded as { default?: unknown }).default;
  if (typeof page !== "function") {
    throw new Error("location detail page module did not export a default page");
  }
  return page as LocationDetailPage;
}

jest.mock("@/lib/preferences/ruby-preference", () => ({
  loadRubyPreference: () => true,
  saveRubyPreference: () => true,
  rubyDisplayAttribute: (enabled: boolean) => (enabled ? "on" : "off"),
}));
jest.mock("../Sidebar", () => ({
  __esModule: true,
  default: ({ toggleSidebar }: { toggleSidebar: () => void }) => (
    <nav id="site-navigation" aria-label="サイドバー">
      <a href="https://example.com/home" onClick={toggleSidebar}>ホーム</a>
      <a href="https://example.com/settings" onClick={toggleSidebar}>設定</a>
    </nav>
  ),
}));
jest.mock("../../ui/ThemeToggle", () => ({
  __esModule: true,
  default: () => <button type="button">テーマ</button>,
}));
jest.mock("../../ui/SkipToContent", () => ({
  __esModule: true,
  default: () => null,
}));

describe("SidebarLayout", () => {
  it("ルビ表示の切り替えを置き、押すと属性と保存値を更新する", () => {
    delete document.documentElement.dataset.ruby;

    render(
      <SidebarLayout
        koFiUsername={null}
        koFiContent={{
          heading: "開発者を支援する",
          message: "支援をお願いします。",
        }}
      >
        <div>ページ本文</div>
      </SidebarLayout>,
    );

    const toggle = screen.getByRole("button", { name: /ルビ/ });
    expect(toggle).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(toggle);

    expect(document.documentElement.dataset.ruby).toBe("off");
    expect(toggle).toHaveAttribute("aria-pressed", "false");
  });

  it("drawerの実装用checkboxを支援技術とTab順から隠し、メニューボタンからナビゲーションを制御する", () => {
    const { container } = render(
      <SidebarLayout
        koFiUsername={null}
        koFiContent={{
          heading: "開発者を支援する",
          message: "支援をお願いします。",
        }}
      >
        <div>ページ本文</div>
      </SidebarLayout>,
    );

    const drawerToggle = container.querySelector<HTMLInputElement>("#drawer");
    const menuButton = screen.getByRole("button", { name: "メニュー" });
    const navigation = screen.getByRole("navigation", { name: "サイドバー" });

    expect(drawerToggle).not.toBeNull();
    expect(drawerToggle).toHaveAttribute("aria-hidden", "true");
    expect(drawerToggle).toHaveAttribute("tabindex", "-1");
    expect(
      screen.queryByRole("checkbox", { name: "ナビゲーションメニュー" }),
    ).not.toBeInTheDocument();
    expect(navigation).toHaveAttribute("id", "site-navigation");
    expect(menuButton).toHaveAttribute("aria-controls", "site-navigation");
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
  });

  it("メニューを開くと可視の閉じる操作へフォーカスを移し、本文をinertにする", async () => {
    const { container } = render(
      <SidebarLayout
        koFiUsername={null}
        koFiContent={{
          heading: "開発者を支援する",
          message: "支援をお願いします。",
        }}
      >
        <div>ページ本文</div>
      </SidebarLayout>,
    );

    const menuButton = screen.getByRole("button", { name: "メニュー" });
    const closeButton = screen.getByRole("button", { name: "閉じる" });
    const drawerContent = container.querySelector(".drawer-content");
    const dialog = screen.getByRole("dialog", { name: "メニュー" });

    fireEvent.click(menuButton);

    expect(menuButton).toHaveAttribute("aria-expanded", "true");
    await waitFor(() => expect(closeButton).toHaveFocus());
    expect(dialog).toContainElement(closeButton);
    expect(drawerContent).toHaveAttribute("inert");
  });

  it("Escapeと閉じる操作で閉じ、フォーカスをメニューボタンへ戻す", async () => {
    const { container } = render(
      <SidebarLayout
        koFiUsername={null}
        koFiContent={{
          heading: "開発者を支援する",
          message: "支援をお願いします。",
        }}
      >
        <div>ページ本文</div>
      </SidebarLayout>,
    );

    const menuButton = screen.getByRole("button", { name: "メニュー" });
    const closeButton = screen.getByRole("button", { name: "閉じる" });
    const drawerContent = container.querySelector(".drawer-content");

    fireEvent.click(menuButton);
    await waitFor(() => expect(closeButton).toHaveFocus());

    fireEvent.keyDown(closeButton, { key: "Escape" });

    await waitFor(() => expect(menuButton).toHaveFocus());
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
    expect(drawerContent).not.toHaveAttribute("inert");

    fireEvent.click(menuButton);
    await waitFor(() => expect(closeButton).toHaveFocus());
    fireEvent.click(closeButton);

    await waitFor(() => expect(menuButton).toHaveFocus());
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
  });

  it("Tabをナビゲーション内で循環させる", async () => {
    render(
      <SidebarLayout
        koFiUsername={null}
        koFiContent={{
          heading: "開発者を支援する",
          message: "支援をお願いします。",
        }}
      >
        <div>ページ本文</div>
      </SidebarLayout>,
    );

    const menuButton = screen.getByRole("button", { name: "メニュー" });
    const closeButton = screen.getByRole("button", { name: "閉じる" });
    const navigation = screen.getByRole("navigation", { name: "サイドバー" });

    fireEvent.click(menuButton);
    await waitFor(() => expect(closeButton).toHaveFocus());

    const links = within(navigation).getAllByRole("link");
    const lastLink = links[links.length - 1];

    lastLink.focus();
    fireEvent.keyDown(lastLink, { key: "Tab" });
    expect(closeButton).toHaveFocus();

    fireEvent.keyDown(closeButton, { key: "Tab", shiftKey: true });
    expect(lastLink).toHaveFocus();
  });

  it("デスクトップ幅では本文をinertにしない", async () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = jest.fn().mockReturnValue({
      matches: true,
      media: "(min-width: 1024px)",
      onchange: null,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      addListener: jest.fn(),
      removeListener: jest.fn(),
      dispatchEvent: jest.fn(),
    }) as unknown as typeof window.matchMedia;

    try {
      const { container } = render(
        <SidebarLayout
          koFiUsername={null}
          koFiContent={{
            heading: "開発者を支援する",
            message: "支援をお願いします。",
          }}
        >
          <div>ページ本文</div>
        </SidebarLayout>,
      );

      const drawerContent = container.querySelector(".drawer-content");
      await waitFor(() => expect(drawerContent).not.toHaveAttribute("inert"));

      fireEvent.click(screen.getByRole("button", { name: "メニュー" }));
      expect(drawerContent).not.toHaveAttribute("inert");
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  it("drawerを閉じる面は読み上げ名を隠す", () => {
    const { container } = render(
      <SidebarLayout
        koFiUsername={null}
        koFiContent={{
          heading: "開発者を支援する",
          message: "支援をお願いします。",
        }}
      >
        <div>ページ本文</div>
      </SidebarLayout>,
    );

    const overlay = container.querySelector(".drawer-overlay");
    if (!(overlay instanceof HTMLElement)) {
      throw new Error("expected the drawer overlay");
    }
    expect(overlay).not.toHaveAttribute("aria-label");
    expect(overlay).toHaveAttribute("aria-hidden", "true");
  });

  it("ヘッダーはスマホの左右配置を維持しつつPC幅でテーマ切替を右寄せにする", () => {
    render(
      <SidebarLayout
        koFiUsername={null}
        koFiContent={{
          heading: "開発者を支援する",
          message: "支援をお願いします。",
        }}
      >
        <div>ページ本文</div>
      </SidebarLayout>,
    );

    const themeToggle = screen.getByRole("button", { name: "テーマ" });
    const menuButton = screen.getByRole("button", { name: "メニュー" });
    const header = themeToggle.parentElement;
    expect(header).not.toBeNull();
    expect(menuButton).toHaveClass("lg:hidden");
    expect(menuButton.compareDocumentPosition(themeToggle)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(header).toHaveClass("justify-between", "lg:justify-end");
  });

  it("共通のメインコンテンツ枠内でページ本文後にKo-fi支援欄を表示する", () => {
    render(
      <SidebarLayout
        koFiUsername="nawashiro"
        koFiContent={{
          heading: "開発者を支援する",
          message: "支援をお願いします。",
        }}
      >
        <div>ページ本文</div>
      </SidebarLayout>,
    );

    const pageContent = screen.getByText("ページ本文");
    const cookiePolicyLink = screen.getByRole("link", {
      name: "クッキーポリシー",
    });
    const supportFrame = screen.getByTitle("開発者を支援する（Ko-fi）");
    const mainContent = pageContent.closest("#main-content");
    const footer = cookiePolicyLink.closest("footer");

    expect(mainContent).toContainElement(supportFrame);
    expect(mainContent?.tagName).toBe("MAIN");
    expect(footer).not.toContainElement(supportFrame);
    expect(pageContent.compareDocumentPosition(supportFrame)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(supportFrame.compareDocumentPosition(cookiePolicyLink)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it("renders the location detail page through the shared main host and keeps Ko-fi after page content", async () => {
    mockLoadLocationPageData.mockResolvedValue({
      status: "success",
      categories: [
        {
          category: "公共施設",
          categoryId: "public-facilities",
          locations: [locationDetailFixture],
        },
      ],
    });

    const page = await getLocationDetailPage()({
      params: Promise.resolve({ id: locationDetailFixture.id }),
    });

    render(
      <SidebarLayout
        koFiUsername="nawashiro"
        koFiContent={{
          heading: "開発者を支援する",
          message: "支援をお願いします。",
        }}
      >
        {page}
      </SidebarLayout>,
    );

    const mains = screen.getAllByRole("main");
    expect(mains).toHaveLength(1);

    const mainContent = mains[0];
    const locationHeading = within(mainContent).getByRole("heading", {
      level: 1,
      name: locationDetailFixture.name,
    });
    const sectionHeadings = within(mainContent).getAllByRole("heading", {
      level: 2,
      name: "車いす情報",
    });
    const supportFrame = within(mainContent).getByTitle("開発者を支援する（Ko-fi）");
    const cookiePolicyLink = screen.getByRole("link", {
      name: "クッキーポリシー",
    });

    expect(mainContent).toHaveAttribute("id", "main-content");
    expect(mainContent).toHaveAttribute("tabindex", "-1");
    expect(within(mainContent).getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(sectionHeadings).toHaveLength(1);
    expect(locationHeading.closest("header")).not.toBeNull();

    expect(mainContent).toContainElement(supportFrame);
    expect(locationHeading.compareDocumentPosition(supportFrame)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(cookiePolicyLink.closest("footer")).not.toContainElement(supportFrame);
  });

  it("規約リンクを共通幅の左端に揃えて最下部に表示する", () => {
    render(
      <SidebarLayout
        koFiUsername="nawashiro"
        koFiContent={{
          heading: "開発者を支援する",
          message: "支援をお願いします。",
        }}
      >
        <div>ページ本文</div>
      </SidebarLayout>,
    );

    const termsLink = screen.getByRole("link", { name: "利用規約" });
    const footerLinkContainer = termsLink.parentElement;
    const footer = termsLink.closest("footer");

    expect(footerLinkContainer).toHaveClass("flex-col", "items-start");
    expect(footerLinkContainer).not.toHaveClass("sm:flex-row");
    expect(footer?.parentElement?.lastElementChild).toBe(footer);
    within(footer as HTMLElement)
      .getAllByRole("link")
      .forEach((link) => {
        expect(link).toHaveClass("text-base-content");
        expect(link).not.toHaveClass("text-base-content/60");
      });
  });

  it("FUNDING.ymlにko_fiがなければ支援欄を表示しない", () => {
    render(
      <SidebarLayout
        koFiUsername={null}
        koFiContent={{
          heading: "開発者を支援する",
          message: "支援をお願いします。",
        }}
      >
        <div>ページ本文</div>
      </SidebarLayout>,
    );

    expect(
      screen.queryByTitle("開発者を支援する（Ko-fi）"),
    ).not.toBeInTheDocument();
  });

  it("public layout exposes exactly one keyboard-focusable main-content landmark", () => {
    render(
      <SidebarLayout
        koFiUsername={null}
        koFiContent={{
          heading: "開発者を支援する",
          message: "支援をお願いします。",
        }}
      >
        <div>公開ページ本文</div>
      </SidebarLayout>,
    );

    const mains = screen.getAllByRole("main");
    expect(mains).toHaveLength(1);
    expect(mains[0]).toHaveAttribute("id", "main-content");
    expect(mains[0]).toHaveAttribute("tabindex", "-1");
    expect((mains[0] as HTMLElement).tabIndex).toBe(-1);
  });
});
