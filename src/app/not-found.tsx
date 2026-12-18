import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/layouts/PageHeader";
import RubyText from "@/lib/ruby/RubyText";

export const metadata: Metadata = {
  title: "ページが見つかりません - 風ぐるま",
};

export default function NotFound() {
  return (
    <div className="py-8">
      <PageHeader
        title="ページが見つかりません"
        description="お探しのページは見つかりませんでした。URLを確認するか、ホームから目的のページを選び直してください。"
      />
      <Link
        href="/"
        className="btn btn-primary gap-0 min-h-[44px] min-w-[44px] rounded-full text-base dark:rounded-sm"
      >
        <RubyText>ホームへ戻る</RubyText>
      </Link>
    </div>
  );
}
