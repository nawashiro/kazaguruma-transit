import type { ReactNode } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import SidebarLayout from "../SidebarLayout";

const mockUsePathname = jest.fn(() => "/");

jest.mock("next/navigation", () => ({
  usePathname: () => mockUsePathname(),
  useRouter: () => ({ push: jest.fn() }),
}));

const koFiContent = {
  heading: "開発者を支援する",
  message: "支援をお願いします。",
};

const PRIMARY_LINKS = [
  { name: "検索", href: "/" },
  { name: "場所", href: "/locations" },
  { name: "はじめて", href: "/beginners-guide" },
] as const;

function baseText(element: Element): string {
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent?.replace(/\s+/g, "") ?? "";
}

function renderShell({
  pathname = "/",
  koFiUsername = null as string | null,
  children = <div>ページ本文</div>,
}: {
  pathname?: string;
  koFiUsername?: string | null;
  children?: ReactNode;
} = {}) {
  mockUsePathname.mockReturnValue(pathname);
  return render(
    <SidebarLayout koFiUsername={koFiUsername} koFiContent={koFiContent}>
      {children}
    </SidebarLayout>,
  );
}

function primaryNavigation() {
  return screen.getByRole("navigation", { name: "メインメニュー" });
}

describe("SidebarLayout", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUsePathname.mockReturnValue("/");
    localStorage.clear();
    delete document.documentElement.dataset.ruby;
    document.documentElement.removeAttribute("data-theme");
    window.history.replaceState(null, "", "/");
  });

  it("主ナビゲーションは3つの実リンクだけを1つのランドマークとして表示する", () => {
    const { container } = renderShell();
    const navigation = primaryNavigation();
    const links = within(navigation).getAllByRole("link");

    expect(screen.getAllByRole("navigation")).toHaveLength(1);
    expect(links).toHaveLength(3);
    expect(links.map((link) => baseText(link))).toEqual(
      PRIMARY_LINKS.map((link) => link.name),
    );
    expect(links.map((link) => link.getAttribute("href"))).toEqual(
      PRIMARY_LINKS.map((link) => link.href),
    );

    expect(
      screen.queryByRole("button", { name: /メニュー/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(container.querySelector("#drawer")).toBeNull();
    expect(container.querySelector(".drawer-side")).toBeNull();
    expect(container.querySelector(".drawer-content")).toBeNull();
    expect(container.querySelector(".drawer-overlay")).toBeNull();

    expect(navigation).toHaveClass("fixed", "inset-x-0", "bottom-0", "lg:sticky");
    expect(navigation).toHaveClass("lg:self-stretch", "lg:bottom-auto");
    expect(navigation).not.toHaveClass("lg:self-start");
    const navigationLinks = within(navigation).getByTestId("navigation-links");
    expect(navigationLinks).toHaveClass(
      "grid",
      "grid-cols-3",
      "lg:sticky",
      "lg:top-[var(--site-header-height,4rem)]",
    );
    expect(navigationLinks).not.toHaveClass("lg:top-0");
    expect(navigation).toHaveClass(
      "lg:sticky",
      "lg:top-[var(--site-header-height,4rem)]",
    );
    expect(navigation).not.toHaveClass("lg:top-0");
    expect(navigationLinks).not.toHaveClass("pt-4");
    expect(links[0]).toHaveClass(
      "min-h-[6.5rem]",
      "pt-4",
      "pb-[calc(0.5rem+env(safe-area-inset-bottom))]",
      "aria-[current]:bg-selected",
    );
  });

  it("ヘッダを上端に固定し、下部ナビより手前に重ねる", () => {
    renderShell();
    const header = screen.getByRole("banner");
    const navigation = primaryNavigation();

    expect(header).toHaveClass("sticky", "top-0", "z-50");
    expect(navigation).toHaveClass("z-40");
    expect(header).not.toHaveClass("z-40");
  });

  it("ヘッダの高さを初回計測とResizeObserverでCSS変数へ反映し、監視を解除する", () => {
    const originalObserver = globalThis.ResizeObserver;
    const originalRect = HTMLElement.prototype.getBoundingClientRect;
    const observe = jest.fn();
    const disconnect = jest.fn();
    const callbacks: ResizeObserverCallback[] = [];
    class MockResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        callbacks.push(callback);
      }
      observe = observe;
      unobserve = jest.fn();
      disconnect = disconnect;
    }
    globalThis.ResizeObserver =
      MockResizeObserver as unknown as typeof ResizeObserver;
    let height = 72;
    HTMLElement.prototype.getBoundingClientRect = jest.fn(
      () => ({ height }) as DOMRect,
    );

    try {
      const { unmount } = renderShell();
      const header = screen.getByRole("banner");
      expect(observe).toHaveBeenCalledWith(header);
      expect(
        document.documentElement.style.getPropertyValue(
          "--site-header-height",
        ),
      ).toBe("72px");

      height = 96;
      callbacks[0]([], {} as ResizeObserver);
      expect(
        document.documentElement.style.getPropertyValue(
          "--site-header-height",
        ),
      ).toBe("96px");

      unmount();
      expect(disconnect).toHaveBeenCalledTimes(1);
      expect(
        document.documentElement.style.getPropertyValue(
          "--site-header-height",
        ),
      ).toBe("");
    } finally {
      HTMLElement.prototype.getBoundingClientRect = originalRect;
      globalThis.ResizeObserver = originalObserver;
    }
  });

  it("ヘッダの高さ確定時にヘッダの下へ隠れたフラグメントの位置を補正する", () => {
    const originalRect = HTMLElement.prototype.getBoundingClientRect;
    const originalScrollBy = window.scrollBy;
    const scrollBy = jest.fn();
    window.scrollBy = scrollBy as typeof window.scrollBy;
    HTMLElement.prototype.getBoundingClientRect = jest.fn(function (
      this: HTMLElement,
    ) {
      if (this.id === "target") {
        return { top: 72, bottom: 200, height: 128 } as DOMRect;
      }
      return { height: 72 } as DOMRect;
    });
    window.history.replaceState(null, "", "#target");

    try {
      const { unmount } = renderShell({
        children: <section id="target">見出し</section>,
      });

      expect(
        document.documentElement.style.getPropertyValue(
          "--site-header-height",
        ),
      ).toBe("72px");
      expect(scrollBy).toHaveBeenCalledTimes(1);
      expect(scrollBy).toHaveBeenCalledWith(0, -8);
      unmount();
    } finally {
      HTMLElement.prototype.getBoundingClientRect = originalRect;
      window.scrollBy = originalScrollBy;
      window.history.replaceState(null, "", "/");
    }
  });

  it.each([
    { pathname: "/", active: "検索", current: "page" },
    { pathname: "/routes", active: "検索", current: "true" },
    { pathname: "/locations", active: "場所", current: "page" },
    { pathname: "/locations/1302", active: "場所", current: "true" },
    { pathname: "/beginners-guide", active: "はじめて", current: "page" },
    { pathname: "/site-guide", active: null, current: null },
    { pathname: "/usage", active: null, current: null },
  ])(
    "$pathname で $active の現在地を $current として示す",
    ({ pathname, active, current }) => {
      renderShell({ pathname });
      const navigation = primaryNavigation();

      for (const link of PRIMARY_LINKS) {
        const element = within(navigation).getByRole("link", {
          name: link.name,
        });
        if (link.name === active) {
          expect(element).toHaveAttribute("aria-current", current);
        } else {
          expect(element).not.toHaveAttribute("aria-current");
        }
      }
    },
  );

  it("ヘッダー左端にサイト案内、右端に表示操作を置き、ブランドを持たない", () => {
    renderShell({ pathname: "/site-guide" });
    const header = screen.getByRole("banner");
    const actions = within(header).getByTestId("header-actions");
    const guide = within(header).getByRole("link", { name: "サイト案内" });
    const ruby = within(header).getByRole("switch", { name: "ルビ" });
    const theme = within(header).getByRole("switch", { name: "テーマ" });

    expect(header).toHaveClass("flex-wrap", "justify-between");
    expect(guide).toHaveAttribute("href", "/site-guide");
    expect(guide).toHaveAttribute("aria-current", "page");
    expect(guide.tagName).toBe("A");
    expect(guide).toHaveClass("link", "font-normal");
    expect(guide).not.toHaveClass("btn");
    expect(guide).not.toHaveAttribute("aria-expanded");
    expect(guide).not.toHaveAttribute("aria-controls");
    expect(within(header).queryByRole("link", { name: "案内" })).not.toBeInTheDocument();
    expect(
      within(header).queryByRole("link", { name: "風ぐるま乗換案内" }),
    ).not.toBeInTheDocument();
    expect(header.querySelector('a[href="/"]')).toBeNull();
    expect(header.querySelector("h1, h2")).toBeNull();
    expect(within(header).getAllByRole("link")).toEqual([guide]);
    expect(actions).toHaveClass(
      "ml-auto",
      "min-w-0",
      "flex-wrap",
      "justify-end",
      "gap-4",
    );
    expect(actions).not.toHaveClass("gap-1");
    expect(
      guide.compareDocumentPosition(actions) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(actions).toContainElement(ruby);
    expect(actions).toContainElement(theme);
    expect(ruby).toHaveClass("toggle");
    expect(ruby.parentElement).toHaveClass("min-h-[44px]", "min-w-[44px]");
    expect(theme.parentElement).toHaveClass("min-h-[44px]", "min-w-[44px]");
    expect(within(header).queryByRole("button")).not.toBeInTheDocument();

    expect(
      within(header).queryByRole("button", { name: /メニュー/ }),
    ).not.toBeInTheDocument();
    expect(
      within(header).queryByRole("button", { name: /文字.*サイズ/ }),
    ).not.toBeInTheDocument();
  });

  it("ルビ切替はヘッダー右上に移り、属性と保存値を更新する", () => {
    renderShell();
    const header = screen.getByRole("banner");
    const toggle = within(header).getByRole("switch", { name: "ルビ" });

    expect(toggle).toBeChecked();
    fireEvent.click(toggle);

    expect(document.documentElement.dataset.ruby).toBe("off");
    expect(toggle).not.toBeChecked();
    expect(toggle.parentElement).toHaveTextContent("ルビ");
  });

  it("本文とフッターに下部固定ナビ分の余白を確保する", () => {
    const { container } = renderShell();
    const body = container.querySelector<HTMLElement>(
      '[data-testid="shell-body"]',
    );
    const footer = container.querySelector("footer");

    expect(body).not.toBeNull();
    expect(body).toHaveClass(
      "pb-[calc(7rem+env(safe-area-inset-bottom))]",
      "lg:pb-0",
    );
    expect(footer).not.toBeNull();
    expect(body).toContainElement(footer);
    const content = body?.querySelector("main > div");
    expect(content).toHaveClass("pb-8");
  });

  it("既存の規約リンクだけをフッターに残し、サイト案内へのリンクを重複させない", () => {
    const { container } = renderShell();
    const footer = container.querySelector("footer");
    if (!(footer instanceof HTMLElement)) {
      throw new Error("expected the shared footer");
    }

    const links = within(footer).getAllByRole("link");
    expect(links.map((link) => baseText(link))).toEqual([
      "利用規約",
      "プライバシーポリシー",
      "クッキーポリシー",
    ]);
    for (const link of links) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link.getAttribute("rel")).toContain("noopener");
      expect(link.getAttribute("rel")).toContain("noreferrer");
      expect(link).toHaveClass("site-footer-link", "min-h-[24px]");
      expect(link).not.toHaveClass("min-h-[44px]");
    }
    const linkList = footer.firstElementChild;
    expect(linkList).toHaveClass("flex", "flex-col", "items-start", "gap-0");
    expect(linkList).not.toHaveClass("flex-wrap");
    expect(linkList).not.toHaveClass("gap-x-6");
    expect(
      within(footer).queryByRole("link", { name: /案内/ }),
    ).not.toBeInTheDocument();
    expect(footer.querySelector('a[href="/site-guide"]')).toBeNull();
  });

  it("本文の後、フッターの前に開発者支援の埋め込みを残す", () => {
    renderShell({ koFiUsername: "nawashiro" });

    const pageContent = screen.getByText("ページ本文");
    const supportFrame = screen.getByTitle("開発者を支援する（Ko-fi）");
    const footer = screen
      .getByRole("link", { name: "クッキーポリシー" })
      .closest("footer");
    const mainContent = pageContent.closest("#main-content");

    expect(mainContent?.tagName).toBe("MAIN");
    expect(mainContent).toContainElement(supportFrame);
    expect(footer).not.toContainElement(supportFrame);
    expect(pageContent.compareDocumentPosition(supportFrame)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(supportFrame.compareDocumentPosition(footer as Element)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it("開発者支援が設定されていないときは埋め込みを表示しない", () => {
    renderShell({ koFiUsername: null });

    expect(
      screen.queryByTitle("開発者を支援する（Ko-fi）"),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole("main")).toHaveLength(1);
  });

  it("共通のメインコンテンツは1つだけで、キーボードから到達できる", () => {
    renderShell();

    const mains = screen.getAllByRole("main");
    expect(mains).toHaveLength(1);
    expect(mains[0]).toHaveAttribute("id", "main-content");
    expect(mains[0]).toHaveAttribute("tabindex", "-1");
  });
});
