import Link from "next/link";

import PageHeader from "@/components/layouts/PageHeader";
import { loadKoFiUsername } from "@/lib/config/ko-fi-funding";
import { buildKoFiPageUrl } from "@/lib/config/ko-fi-config";
import { createPageMetadata } from "@/lib/site/site-metadata";
import RubyText from "@/lib/ruby/RubyText";

export const metadata = createPageMetadata({
  path: "/site-guide",
  title: "サイト案内 - 風ぐるま",
});

const INTERNAL_LINKS = [
  { section: "参加する", name: "意見交換", href: "/discussions" },
  { section: "このサイトを使う", name: "サイトの使い方", href: "/usage" },
  { section: "このサイトを使う", name: "設定", href: "/settings" },
  { section: "サイトについて", name: "受賞", href: "/award" },
  { section: "サイトについて", name: "ライセンス", href: "/license" },
] as const;

const EXTERNAL_LINKS = [
  {
    section: "サイトについて",
    name: "更新情報",
    href: "https://github.com/nawashiro/kazaguruma-transit/releases",
  },
  {
    section: "規約",
    name: "利用規約",
    href: "https://halved-hamster-4a1.notion.site/1cf78db44c3d80019017cfc156b181e3",
  },
  {
    section: "規約",
    name: "プライバシーポリシー",
    href: "https://halved-hamster-4a1.notion.site/1cf78db44c3d80b2a6d4d045e850407c",
  },
  {
    section: "規約",
    name: "クッキーポリシー",
    href: "https://halved-hamster-4a1.notion.site/1cf78db44c3d80d0ba82d66f451b9ff1",
  },
] as const;

const SECTIONS = ["参加する", "このサイトを使う", "サイトについて", "規約"] as const;

function LinkList({
  items,
}: {
  items: ReadonlyArray<{ name: string; href: string }>;
}) {
  return (
    <ul className="flex flex-col">
      {items.map((item) => (
        <li key={item.href}>
          <Link
            href={item.href}
            className="link inline-flex min-h-[44px] items-center text-base"
          >
            <RubyText>{item.name}</RubyText>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ExternalLinkList({
  items,
}: {
  items: ReadonlyArray<{ name: string; href: string }>;
}) {
  return (
    <ul className="flex flex-col">
      {items.map((item) => (
        <li key={item.href}>
          <a
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            className="link inline-flex min-h-[44px] items-center text-base"
          >
            <RubyText>{item.name}</RubyText>
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function SiteGuidePage() {
  const koFiUsername = loadKoFiUsername();

  return (
    <div className="space-y-6 pb-8">
      <PageHeader title="サイト案内" />
      {SECTIONS.map((section) => (
        <section
          key={section}
          className="card card-border bg-base-100"
        >
          <div className="card-body gap-2 p-4 sm:p-6">
            <h2 className="card-title inline gap-0 text-xl">
              <RubyText>{section}</RubyText>
            </h2>
            <LinkList
              items={INTERNAL_LINKS.filter(
                (item) => item.section === section,
              )}
            />
            <ExternalLinkList
              items={EXTERNAL_LINKS.filter(
                (item) => item.section === section,
              )}
            />
          </div>
        </section>
      ))}
      {koFiUsername && (
        <section className="card card-border bg-base-100">
          <div className="card-body gap-2 p-4 sm:p-6">
            <h2 className="card-title inline gap-0 text-xl">
              <RubyText>開発者を支援する</RubyText>
            </h2>
            <ExternalLinkList
              items={[
                {
                  name: "開発者を支援する",
                  href: buildKoFiPageUrl(koFiUsername),
                },
              ]}
            />
          </div>
        </section>
      )}
    </div>
  );
}
