import type { ReactNode } from "react";

import RubyText from "@/lib/ruby/RubyText";
import Breadcrumbs, { type BreadcrumbItem } from "./Breadcrumbs";

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  breadcrumbs?: BreadcrumbItem[];
}

/**
 * ページ先頭の見出しと補足情報を一貫した左揃えで表示する。見出し・説明・補足の
 * 文字は、文字列だけでなく要素やフラグメントでもルビを組む。
 */
export default function PageHeader({
  title,
  description,
  eyebrow,
  breadcrumbs,
}: PageHeaderProps) {
  return (
    <header className="my-4 space-y-2">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <Breadcrumbs items={breadcrumbs} />
      )}
      {eyebrow && (
        <p className="font-semibold">
          <RubyText>{eyebrow}</RubyText>
        </p>
      )}
      <h1 className="text-3xl font-bold">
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
