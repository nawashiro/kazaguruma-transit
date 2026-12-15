import Link from "next/link";

import Ruby from "@/lib/ruby/Ruby";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export default function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="パンくずリスト" className="breadcrumbs text-base">
      <ul>
        {items.map((item, index) => {
          const isCurrent = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`}>
              {isCurrent || item.href === undefined ? (
                <span aria-current={isCurrent ? "page" : undefined}>
                  <Ruby text={item.label} />
                </span>
              ) : (
                <Link href={item.href}>
                  <Ruby text={item.label} />
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
