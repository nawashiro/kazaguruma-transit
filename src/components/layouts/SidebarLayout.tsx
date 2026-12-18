"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import Sidebar from "./Sidebar";
import ThemeToggle from "../ui/ThemeToggle";
import SkipToContent from "../ui/SkipToContent";
import RubyToggle from "../ui/RubyToggle";
import KoFiSupport from "@/components/features/KoFiSupport";
import type { KoFiContent } from "@/types/ko-fi";
import RubyText from "@/lib/ruby/RubyText";

const PAGE_CONTAINER_CLASS_NAME = "mx-auto w-full max-w-4xl px-4";
const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), summary, input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (container === null) return [];

  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) =>
      !element.hasAttribute("disabled") &&
      element.tabIndex >= 0 &&
      element.closest('[aria-hidden="true"]') === null,
  );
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
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const drawerContentRef = useRef<HTMLDivElement>(null);
  const drawerSideRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef(false);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;

    const media = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const content = drawerContentRef.current;
    if (content === null) return;

    if (isDrawerOpen && !isDesktop) {
      content.setAttribute("inert", "");
    } else {
      content.removeAttribute("inert");
    }
  }, [isDrawerOpen, isDesktop]);

  useEffect(() => {
    if (isDrawerOpen && !isDesktop) {
      closeButtonRef.current?.focus();
      return;
    }

    if (!isDrawerOpen && returnFocusRef.current) {
      returnFocusRef.current = false;
      menuButtonRef.current?.focus();
    }
  }, [isDrawerOpen, isDesktop]);

  const closeDrawer = useCallback(() => {
    returnFocusRef.current = true;
    setIsDrawerOpen(false);
  }, []);

  const handleDrawerKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeDrawer();
        return;
      }

      if (event.key !== "Tab") return;

      const focusableElements = getFocusableElements(drawerSideRef.current);
      if (focusableElements.length === 0) return;

      const first = focusableElements[0];
      const last = focusableElements[focusableElements.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    },
    [closeDrawer],
  );

  return (
    <>
      <SkipToContent />
      <div className="drawer lg:drawer-open">
        <input
          id="drawer"
          type="checkbox"
          className="drawer-toggle"
          checked={isDrawerOpen}
          onChange={(event) => setIsDrawerOpen(event.target.checked)}
          tabIndex={-1}
          aria-hidden="true"
        />
        <div
          className="drawer-side z-40"
          style={
            isDrawerOpen
              ? { visibility: "visible", transitionProperty: "opacity" }
              : undefined
          }
        >
          <label
            htmlFor="drawer"
            aria-hidden="true"
            className="drawer-overlay"
          ></label>
          <div
            ref={drawerSideRef}
            className="flex h-full w-80 flex-col bg-base-200"
            role={isDesktop ? undefined : "dialog"}
            aria-modal={isDesktop ? undefined : true}
            aria-label={isDesktop ? undefined : "メニュー"}
            onKeyDown={handleDrawerKeyDown}
          >
            <div className="flex justify-end p-2 lg:hidden">
              <button
                ref={closeButtonRef}
                type="button"
                className="btn btn-ghost gap-0 min-h-[44px] min-w-[44px] rounded-full text-base dark:rounded-sm"
                onClick={closeDrawer}
              >
                <X className="h-5 w-5" aria-hidden="true" />
                <RubyText>閉じる</RubyText>
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <Sidebar
                koFiUsername={koFiUsername}
                toggleSidebar={closeDrawer}
              />
            </div>
          </div>
        </div>
        <div
          ref={drawerContentRef}
          className="drawer-content flex flex-col min-h-screen"
        >
          <div className="flex items-center justify-between lg:justify-end p-2">
            <button
              ref={menuButtonRef}
              type="button"
              className="btn gap-0 text-base btn-ghost drawer-button lg:hidden rounded-full dark:rounded-sm"
              aria-expanded={isDrawerOpen}
              aria-controls="site-navigation"
              onClick={() => setIsDrawerOpen(true)}
            >
              <Menu className="inline-block w-6 h-6 stroke-current" aria-hidden="true" />
              <RubyText>メニュー</RubyText>
            </button>
            <ThemeToggle />
          </div>
          <main id="main-content" className="flex-grow" tabIndex={-1}>
            <div
              className={`${PAGE_CONTAINER_CLASS_NAME} flex flex-col gap-8`}
            >
              {children}
              {koFiUsername && (
                <KoFiSupport username={koFiUsername} content={koFiContent} />
              )}
            </div>
          </main>
          <footer className="py-4">
            <div
              className={`${PAGE_CONTAINER_CLASS_NAME} flex flex-col items-start gap-2`}
            >
              <a
                href="https://halved-hamster-4a1.notion.site/1cf78db44c3d80019017cfc156b181e3"
                target="_blank"
                rel="noopener noreferrer"
                className="link inline-block text-base text-base-content hover:underline"
              >
                <RubyText>利用規約
              </RubyText></a>
              <a
                href="https://halved-hamster-4a1.notion.site/1cf78db44c3d80b2a6d4d045e850407c"
                target="_blank"
                rel="noopener noreferrer"
                className="link inline-block text-base text-base-content hover:underline"
              >
                <RubyText>プライバシーポリシー
              </RubyText></a>
              <a
                href="https://halved-hamster-4a1.notion.site/1cf78db44c3d80d0ba82d66f451b9ff1"
                target="_blank"
                rel="noopener noreferrer"
                className="link inline-block text-base text-base-content hover:underline"
              >
                <RubyText>クッキーポリシー
              </RubyText></a>
            </div>
          </footer>
        </div>
      </div>
      <RubyToggle />
    </>
  );
}
