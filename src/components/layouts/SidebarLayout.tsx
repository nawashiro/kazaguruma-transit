"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import Sidebar from "./Sidebar";
import ThemeToggle from "../ui/ThemeToggle";
import SkipToContent from "../ui/SkipToContent";
import RubyToggle from "../ui/RubyToggle";
import KoFiSupport from "@/components/features/KoFiSupport";
import type { KoFiContent } from "@/types/ko-fi";
import RubyText from "@/lib/ruby/RubyText";

const PAGE_CONTAINER_CLASS_NAME = "mx-auto w-full max-w-4xl px-4";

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
        aria-label="ナビゲーションメニュー"
      />
      <div className="drawer-side z-40">
        <label
          htmlFor="drawer"
          aria-hidden="true"
          className="drawer-overlay"
        ></label>
        <Sidebar
          koFiUsername={koFiUsername}
          toggleSidebar={() => {
            setIsDrawerOpen(false);
          }}
        />
      </div>
      <div className="drawer-content flex flex-col min-h-screen">
        <div className="flex items-center justify-between lg:justify-end p-2">
          <button
            type="button"
            className="btn gap-0 text-base btn-ghost drawer-button lg:hidden rounded-full dark:rounded-sm"
            aria-expanded={isDrawerOpen}
            aria-controls="drawer"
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
