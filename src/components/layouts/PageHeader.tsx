import type { ReactNode } from "react";

import Ruby from "@/lib/ruby/Ruby";
import Breadcrumbs, { type BreadcrumbItem } from "./Breadcrumbs";

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  breadcrumbs?: BreadcrumbItem[];
}

function withRuby(node: ReactNode): ReactNode {
  return typeof node === "string" ? <Ruby text={node} /> : node;
}

/**
 * ページ先頭の見出しと補足情報を一貫した左揃えで表示する。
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
      {eyebrow && <p className="font-semibold">{withRuby(eyebrow)}</p>}
      <h1 className="text-3xl font-bold">{withRuby(title)}</h1>
      {description && (
        <p className="whitespace-pre-line text-lg">{withRuby(description)}</p>
      )}
    </header>
  );
}
