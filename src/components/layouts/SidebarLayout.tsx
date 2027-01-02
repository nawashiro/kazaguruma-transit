"use client";

import { BookOpen, MapPin, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import ThemeToggle from "../ui/ThemeToggle";
import SkipToContent from "../ui/SkipToContent";
import RubyToggle from "../ui/RubyToggle";
import KoFiSupport from "@/components/features/KoFiSupport";
import type { KoFiContent } from "@/types/ko-fi";
import RubyText from "@/lib/ruby/RubyText";

const PAGE_CONTAINER_CLASS_NAME = "mx-auto w-full max-w-4xl px-4";

const PRIMARY_LINKS = [
  { name: "検索", href: "/", icon: Search },
  { name: "場所", href: "/locations", icon: MapPin },
  { name: "はじめて", href: "/beginners-guide", icon: BookOpen },
] as const;

function currentFor(href: string, pathname: string): "page" | "true" | undefined {
  if (href === "/") {
    if (pathname === "/") return "page";
    if (pathname === "/routes" || pathname.startsWith("/routes/")) return "true";
    return undefined;
  }
  if (href === "/locations") {
    if (pathname === "/locations") return "page";
    if (pathname.startsWith("/locations/")) return "true";
    return undefined;
  }
  return pathname === href ? "page" : undefined;
}

export default function SidebarLayout({
  children,
  koFiUsername,
  koFiContent,
}: {
  children: React.ReactNode;
  koFiUsername: string | null;
  koFiContent: KoFiContent;
}) {
  const pathname = usePathname() ?? "/";
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const header = headerRef.current;
    if (header === null) {
      return;
    }
    const updateHeaderHeight = () => {
      const headerHeight = header.getBoundingClientRect().height;
      document.documentElement.style.setProperty(
        "--site-header-height",
        `${headerHeight}px`,
      );
      const rawId = window.location.hash.slice(1);
      if (rawId.length === 0) {
        return;
      }
      let id = rawId;
      try {
        id = decodeURIComponent(rawId);
      } catch {
        return;
      }
      const target = document.getElementById(id);
      if (target === null) {
        return;
      }
      const targetTop = target.getBoundingClientRect().top;
      if (targetTop < 0) {
        return;
      }
      const scrollPaddingTop = Number.parseFloat(
        getComputedStyle(document.documentElement).scrollPaddingTop,
      );
      const visibleTop = Number.isFinite(scrollPaddingTop)
        ? scrollPaddingTop
        : headerHeight + 8;
      if (targetTop < visibleTop - 0.5) {
        window.scrollBy(0, targetTop - visibleTop);
      }
    };
    updateHeaderHeight();
    if (typeof ResizeObserver === "undefined") {
      return () => {
        document.documentElement.style.removeProperty("--site-header-height");
      };
    }
    const observer = new ResizeObserver(updateHeaderHeight);
    observer.observe(header);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty("--site-header-height");
    };
  }, []);

  return (
    <>
      <SkipToContent />
      <div className="flex min-h-screen flex-col lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
        <header
          ref={headerRef}
          className="sticky top-0 z-50 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-base-100 px-4 py-2 lg:col-span-2"
        >
          <Link
            href="/site-guide"
            aria-current={pathname === "/site-guide" ? "page" : undefined}
            className="link inline-flex min-h-[44px] min-w-[44px] items-center px-1 text-base font-normal underline-offset-4"
          >
            <RubyText>サイト案内</RubyText>
          </Link>
          <div
            data-testid="header-actions"
            className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-4"
          >
            <RubyToggle />
            <ThemeToggle />
          </div>
        </header>
        <nav
          id="site-navigation"
          aria-label="メインメニュー"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-base-100 lg:sticky lg:top-[var(--site-header-height,4rem)] lg:bottom-auto lg:col-start-1 lg:row-start-2 lg:flex lg:flex-col lg:self-stretch lg:border-r lg:border-t-0 lg:bg-base-100"
        >
          <div
            data-testid="navigation-links"
            className="grid grid-cols-3 lg:sticky lg:top-[var(--site-header-height,4rem)] lg:flex lg:flex-col lg:gap-1 lg:p-2 lg:pb-2"
          >
            {PRIMARY_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={currentFor(item.href, pathname)}
                  className="flex min-h-[6.5rem] flex-col items-center justify-center gap-1 px-2 pt-4 pb-[calc(0.5rem+env(safe-area-inset-bottom))] text-base text-base-content hover:bg-base-200 aria-[current]:bg-selected aria-[current]:font-bold aria-[current]:text-primary lg:min-h-[44px] lg:flex-row lg:justify-start lg:gap-3 lg:rounded-field lg:px-3 lg:py-0"
                >
                  <Icon className="h-6 w-6 shrink-0" aria-hidden="true" />
                  <RubyText>{item.name}</RubyText>
                </Link>
              );
            })}
          </div>
        </nav>
        <div
          data-testid="shell-body"
          className="flex min-w-0 flex-1 flex-col pb-[calc(7rem+env(safe-area-inset-bottom))] lg:col-start-2 lg:row-start-2 lg:pb-0"
        >
          <main id="main-content" className="flex-grow" tabIndex={-1}>
            <div
              className={`${PAGE_CONTAINER_CLASS_NAME} flex flex-col gap-8 pb-8`}
            >
              {children}
              {koFiUsername && (
                <KoFiSupport username={koFiUsername} content={koFiContent} />
              )}
            </div>
          </main>
          <footer className="mt-auto border-t border-line py-4">
            <div
              className={`${PAGE_CONTAINER_CLASS_NAME} flex flex-col items-start gap-0`}
            >
              <a
                href="https://halved-hamster-4a1.notion.site/1cf78db44c3d80019017cfc156b181e3"
                target="_blank"
                rel="noopener noreferrer"
                className="site-footer-link link inline-flex min-h-[24px] items-center text-base text-base-content hover:underline"
              >
                <RubyText>利用規約</RubyText>
              </a>
              <a
                href="https://halved-hamster-4a1.notion.site/1cf78db44c3d80b2a6d4d045e850407c"
                target="_blank"
                rel="noopener noreferrer"
                className="site-footer-link link inline-flex min-h-[24px] items-center text-base text-base-content hover:underline"
              >
                <RubyText>プライバシーポリシー</RubyText>
              </a>
              <a
                href="https://halved-hamster-4a1.notion.site/1cf78db44c3d80d0ba82d66f451b9ff1"
                target="_blank"
                rel="noopener noreferrer"
                className="site-footer-link link inline-flex min-h-[24px] items-center text-base text-base-content hover:underline"
              >
                <RubyText>クッキーポリシー</RubyText>
              </a>
            </div>
          </footer>
        </div>
      </div>
    </>
  );
}
