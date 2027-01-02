import type { ReactNode } from "react";

import RubyText from "@/lib/ruby/RubyText";
import Breadcrumbs, { type BreadcrumbItem } from "./Breadcrumbs";

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  symbol?: ReactNode;
}

/**
 * ページ先頭の見出しと補足情報を表示する。見出し・説明・補足の文字は、
 * 文字列だけでなく要素やフラグメントでもルビを組む。シンボルを渡したときは、
 * 見出しだけを中央揃えにする。
 */
export default function PageHeader({
  title,
  description,
  eyebrow,
  breadcrumbs,
  symbol,
}: PageHeaderProps) {
  return (
    <header className="my-4 space-y-2">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <Breadcrumbs items={breadcrumbs} />
      )}
      {symbol && (
        <div data-testid="page-symbol" className="flex justify-center">
          {symbol}
        </div>
      )}
      {eyebrow && (
        <p className="font-semibold">
          <RubyText>{eyebrow}</RubyText>
        </p>
      )}
      <h1 className={`text-3xl font-bold${symbol ? " text-center" : ""}`}>
        <RubyText>{title}</RubyText>
      </h1>
      {description && (
        <p className="whitespace-pre-line text-lg">
          <RubyText>{description}</RubyText>
        </p>
      )}
    </header>
  );
}
