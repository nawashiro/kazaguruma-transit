import Link from "next/link";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

// Rubyful v2は対象要素のinnerHTMLを複数のrubyへ置き換える。DaisyUIのパンくずは
// li直下の要素をgap付きのflexコンテナにするため、ラベルの文字は内側のspanに包み、
// ruby区画をそのspanの中へ収める。
function RubyLabel({ children }: { children: string }) {
  return <span className="ruby-text">{children}</span>;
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
                  <RubyLabel>{item.label}</RubyLabel>
                </span>
              ) : (
                <Link href={item.href}>
                  <RubyLabel>{item.label}</RubyLabel>
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
