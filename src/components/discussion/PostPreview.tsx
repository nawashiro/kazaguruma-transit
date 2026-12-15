"use client";

import React from "react";
import Button from "@/components/ui/Button";
import RubyText from "@/lib/ruby/RubyText";

interface PostPreviewProps {
  content: string;
  busStopTag?: string;
  onConfirm: () => void;
  onCancel: () => void;
  isLoading?: boolean;
}

export function PostPreview({
  content,
  busStopTag,
  onConfirm,
  onCancel,
  isLoading = false,
}: PostPreviewProps) {
  return (
    <div
      className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 bg-gray-50 dark:bg-gray-800"
      role="region"
      aria-labelledby="preview-title"
    >
      <h3 id="preview-title" className="text-lg font-medium mb-3">
        <RubyText>投稿プレビュー
      </RubyText></h3>

      <div className="mb-4">
        <div
          className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-600 rounded-lg p-4"
          role="article"
          aria-label="投稿内容プレビュー"
        >
          {busStopTag && (
            <div className="mb-2">
              <span className="badge badge-primary badge-md"><RubyText>{busStopTag}</RubyText></span>
            </div>
          )}

          <div
            className="prose prose-sm dark:prose-invert max-w-none"
            role="document"
          >
            {content.split("\n").map((line, index) => (
              <p key={index} className="mb-2 last:mb-0">
                {line || "\u00A0"}
              </p>
            ))}
          </div>
        </div>
      </div>

      <div className="text-base text-base-content mb-4">
        <RubyText><p>この投稿はモデレーターによる承認後に表示されます。</p>
      </RubyText></div>

      <div className="flex gap-2">
        <Button
          type="button"
          onClick={onCancel}
          className="flex-1"
          secondary
          disabled={isLoading}
        >
          編集に戻る
        </Button>
        <Button
          onClick={onConfirm}
          className="flex-1"
          disabled={isLoading}
          loading={isLoading}
        >
          {isLoading ? "投稿中..." : "投稿する"}
        </Button>
      </div>
    </div>
  );
}
