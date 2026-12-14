import type { ReactNode } from "react";
import { Info } from "lucide-react";
import RubyText from "@/lib/ruby/RubyText";

interface NoticeCardProps {
  /** 見出しへの参照に使うID。省略時は見出しのIDを作らない。 */
  headingId?: string;
  title: string;
  children: ReactNode;
}

/**
 * 運営からのお知らせと結果ページの提案で共用する、情報を知らせるカード。
 * アイコンは見出しの文字に添える装飾で、読み上げ名には含めない。
 */
export default function NoticeCard({
  headingId,
  title,
  children,
}: NoticeCardProps) {
  return (
    <section
      className="card card-border w-full bg-base-100 shadow-sm"
      {...(headingId === undefined ? {} : { "aria-labelledby": headingId })}
    >
      <div className="card-body gap-4 p-4 sm:p-6">
        <h2 id={headingId} className="card-title flex gap-0">
          <Info className="mr-1 h-6 w-6 shrink-0 text-info" aria-hidden="true" />
          <span className="gap-0"><RubyText>{title}</RubyText></span>
        </h2>
        {children}
      </div>
    </section>
  );
}
