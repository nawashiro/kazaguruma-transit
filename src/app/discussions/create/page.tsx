"use client";

export const dynamic = "force-dynamic";

import React, { useState } from "react";
import { Lightbulb, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/auth-context";
import {
  isDiscussionsEnabled,
  getNostrServiceConfig,
} from "@/lib/config/discussion-config";
import { createNostrService } from "@/lib/nostr/nostr-service";
import { getAdminPubkeyHex } from "@/lib/nostr/nostr-utils";
import { formatBip39JapaneseMnemonicPreviewFromPubkey } from "@/lib/nostr/mnemonic-utils";
import {
  processDiscussionCreationFlow,
  type DiscussionCreationForm,
} from "@/lib/discussion/user-creation-flow";
import Button from "@/components/ui/Button";
import PageHeader from "@/components/layouts/PageHeader";
import { UserIdentity } from "@/components/ui/UserIdentity";
import { logger } from "@/utils/logger";
import { buildLoginRoute } from "@/lib/navigation/auth-route";
import { getCurrentRoute } from "@/lib/navigation/current-route";
import { useSessionDraft } from "@/lib/forms/use-session-draft";
import { DISCUSSION_DESCRIPTION_MAX_LENGTH } from "@/lib/discussion/limits";
import RubyText from "@/lib/ruby/RubyText";

const ADMIN_PUBKEY = getAdminPubkeyHex();
const nostrService = createNostrService(getNostrServiceConfig());
const DISCUSSION_CREATE_DRAFT_KEY = "kazaguruma:draft:discussion-create";

interface DiscussionCreateDraft {
  title: string;
  description: string;
  moderators: string[];
  moderatorInput: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isDiscussionCreateDraft(value: unknown): value is DiscussionCreateDraft {
  return (
    isRecord(value) &&
    typeof value.title === "string" &&
    typeof value.description === "string" &&
    Array.isArray(value.moderators) &&
    value.moderators.every(
      (moderator): moderator is string => typeof moderator === "string",
    ) &&
    typeof value.moderatorInput === "string"
  );
}

const EMPTY_DISCUSSION_CREATE_DRAFT: DiscussionCreateDraft = {
  title: "",
  description: "",
  moderators: [],
  moderatorInput: "",
};

export default function DiscussionCreatePage() {
  const router = useRouter();
  const { user, signEvent } = useAuth();

  const { draft, setDraft, clearDraft } = useSessionDraft(
    DISCUSSION_CREATE_DRAFT_KEY,
    EMPTY_DISCUSSION_CREATE_DRAFT,
    isDiscussionCreateDraft,
  );
  const formData: DiscussionCreationForm = {
    title: draft.title,
    description: draft.description,
    moderators: draft.moderators,
  };
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [successMessage, setSuccessMessage] = useState<string>("");
  const [createdNaddr, setCreatedNaddr] = useState<string>("");

  const createInternalDiscussionId = (): string =>
    `discussion-${crypto.randomUUID().toLowerCase()}`;

  if (!isDiscussionsEnabled()) {
    return (
      <div className="py-8">
        <PageHeader
          title="会話作成"
          description="この機能は現在利用できません。"
        />
      </div>
    );
  }

  const handleSubmit = async () => {
    if (!user.isLoggedIn) {
      router.push(buildLoginRoute(getCurrentRoute()));
      return;
    }

    // クライアントサイドバリデーション
    const errors: string[] = [];

    if (!formData.title.trim()) {
      errors.push("タイトルは必須です");
    } else if (formData.title.length > 100) {
      errors.push("タイトルは100文字以内で入力してください");
    }

    if (!formData.description.trim()) {
      errors.push("説明は必須です");
    } else if (
      formData.description.length > DISCUSSION_DESCRIPTION_MAX_LENGTH
    ) {
      errors.push("説明は1000文字以内で入力してください");
    }

    const moderators = draft.moderatorInput
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (moderators.length > 0) {
      const { isValidNpub } = await import("@/lib/nostr/nostr-utils");
      const invalidModerators = moderators.filter((mod) => !isValidNpub(mod));
      if (invalidModerators.length > 0) {
        errors.push("無効なモデレーターIDが含まれています");
      }
    }

    if (errors.length > 0) {
      setErrors(errors);
      return;
    }

    setIsSubmitting(true);
    setErrors([]);
    setSuccessMessage("");

    try {
      const formDataWithModerators = {
        ...formData,
        moderators,
        dTag: createInternalDiscussionId(),
      };

      const result = await processDiscussionCreationFlow({
        formData: formDataWithModerators,
        userPubkey: user.pubkey || "",
        adminPubkey: ADMIN_PUBKEY,
        signEvent,
        publishEvent: (event) => nostrService.publishSignedEvent(event),
        publishListingRequest: false,
      });

      if (result.success && result.discussionNaddr) {
        setCreatedNaddr(result.discussionNaddr);
        setSuccessMessage(result.successMessage || "");

        clearDraft();
      } else {
        setErrors(result.errors);
      }
    } catch (error) {
      logger.error("Failed to create discussion:", error);
      setErrors(["会話作成中に予期しないエラーが発生しました"]);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoToDiscussion = () => {
    if (createdNaddr) {
      router.push(`/discussions/${createdNaddr}`);
    }
  };

  const addModerator = () => {
    const trimmedInput = draft.moderatorInput.trim();
    if (trimmedInput && !formData.moderators.includes(trimmedInput)) {
      setDraft((prev) => ({
        ...prev,
        moderators: [...prev.moderators, trimmedInput],
        moderatorInput: "",
      }));
    }
  };

  const removeModerator = (npub: string) => {
    setDraft((prev) => ({
      ...prev,
      moderators: prev.moderators.filter((m) => m !== npub),
    }));
  };

  // 成功画面
  if (successMessage && createdNaddr) {
    return (
      <div className="py-8">
        <div>
          <PageHeader title="会話作成完了" />

          <div className="card bg-base-100 shadow-lg border border-gray-200 dark:border-gray-700">
            <div className="card-body">
              <div className="prose prose-sm dark:prose-invert max-w-none">
                <RubyText>{successMessage.split("\n").map((line, idx) => (
                  <p key={idx} className="mb-2">
                    {line || "\u00A0"}
                  </p>
                ))}
              </RubyText></div>

              <div className="flex gap-4 mt-6">
                <Button onClick={handleGoToDiscussion}>会話を開始する</Button>
                <Button onClick={() => router.push("/discussions")} secondary>
                  会話一覧に戻る
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="py-8">
      <div>
        <div className="mb-8">
          <PageHeader
            title="会話を作成"
            breadcrumbs={[
              { label: "会話一覧", href: "/discussions" },
              { label: "会話を作成" },
            ]}
          />

          {/* 3ステップ説明 */}
          <div className="card bg-base-100 shadow-sm border border-gray-200 dark:border-gray-700 mb-8">
            <div className="card-body">
              <h2 className="text-xl font-semibold mb-4">
                <RubyText>作成の流れ
              </RubyText></h2>
              <div className="space-y-4">
                <RubyText><div className="flex gap-4 items-center">
                  <div className="flex-shrink-0">
                    <Lightbulb className="w-6 h-6 text-primary" aria-hidden="true" />
                  </div>
                  <p className="text-base text-base-content">
                    作成すればURLが作られて、すぐに会話を始めることができます。
                  </p>
                </div>
                <div className="flex gap-4 items-center">
                  <div className="flex-shrink-0">
                    <ShieldCheck className="w-6 h-6 text-primary" aria-hidden="true" />
                  </div>
                  <p className="text-base text-base-content">
                    会話一覧への掲載は、基本情報タブから申請できます。管理人が確認します。
                  </p>
                </div>
                <div className="flex gap-4 items-center">
                  <div className="flex-shrink-0">
                    <Users className="w-6 h-6 text-primary" aria-hidden="true" />
                  </div>
                  <p className="text-base text-base-content">
                    悪意のある書き込みを防ぐために、投稿を手作業で承認する必要があります。一日の終わりなどにまとめてやるのがおすすめです。仲間と一緒に作業することもできます。
                  </p>
                </div>
              </RubyText></div>
            </div>
          </div>
        </div>

        <div>
          <div className="card bg-base-100 shadow-lg border border-gray-200 dark:border-gray-700">
            <div className="card-body">
              <h2 className="text-xl font-semibold mb-6">
                <RubyText>会話情報を入力
              </RubyText></h2>

              <div className="space-y-6">
                <div>
                  <label htmlFor="title" className="label">
                    <RubyText><span className="label-text">タイトル *</span>
                  </RubyText></label>
                  <input
                    id="title"
                    type="text"
                    value={formData.title}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        title: e.target.value,
                      }))
                    }
                    className="input w-full"
                    placeholder="会話のタイトルを入力してください"
                    required
                    disabled={isSubmitting}
                    maxLength={100}
                    autoComplete="off"
                  />
                  <div className="text-base-content mt-1">
                    <RubyText>{formData.title.length}/100文字</RubyText>
                  </div>
                </div>

                <div>
                  <label htmlFor="description" className="label">
                    <RubyText><span className="label-text">説明 *</span>
                  </RubyText></label>
                  <textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    className="textarea w-full h-32"
                    placeholder="どのような会話にしたいか説明してください"
                    required
                    disabled={isSubmitting}
                    maxLength={DISCUSSION_DESCRIPTION_MAX_LENGTH}
                    autoComplete="off"
                  />
                  <div className="text-base-content mt-1">
                    <RubyText>
                      {formData.description.length}/{DISCUSSION_DESCRIPTION_MAX_LENGTH}文字
                    </RubyText>
                  </div>
                </div>

                <div>
                  <label htmlFor="moderators" className="label">
                    <RubyText><span className="label-text">モデレーター（任意）</span>
                  </RubyText></label>

                  {formData.moderators.length > 0 && (
                    <div className="space-y-2 mb-2">
                      {formData.moderators.map((npub) => (
                        <div
                          key={npub}
                          className="flex min-w-0 items-center justify-between gap-3 rounded-box border border-base-300 bg-base-100 p-3"
                        >
                          <UserIdentity pubkey={npub} />
                          <button
                            type="button"
                            onClick={() => removeModerator(npub)}
                            className="btn text-base btn-ghost gap-0 min-h-[44px] min-w-[44px] rounded-full dark:rounded-sm p-0"
                            aria-label={`モデレーター ${formatBip39JapaneseMnemonicPreviewFromPubkey(npub)} を削除`}
                            disabled={isSubmitting}
                          ><RubyText>×</RubyText></button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="text-base-content mt-1 mb-2">
                    <RubyText>投稿の承認を手伝ってくれる人のユーザーIDを入力してください。
                  </RubyText></div>

                  <div className="join w-full">
                    <input
                      id="moderators"
                      type="text"
                      value={draft.moderatorInput}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          moderatorInput: e.target.value,
                        }))
                      }
                      className="input join-item h-11 min-h-[44px] flex-1"
                      placeholder="npub1..."
                      disabled={isSubmitting}
                      autoComplete="off"
                    />
                    <Button
                      joined
                      onClick={addModerator}
                      disabled={!draft.moderatorInput.trim() || isSubmitting}
                      className="join-item h-11 rounded-r-full dark:rounded-r-sm"
                    >
                      追加
                    </Button>
                  </div>
                </div>

                {errors.length > 0 && (
                  <div className="alert alert-error alert-soft text-base-content!" role="alert" aria-live="assertive">
                    <ul className="text-base">
                      {errors.map((error, index) => (
                        <li key={index}><RubyText>{error}</RubyText></li>
                      ))}
                    </ul>
                  </div>
                )}

                <Button
                  onClick={handleSubmit}
                  className="w-full"
                  disabled={
                    isSubmitting ||
                    !formData.title.trim() ||
                    !formData.description.trim()
                  }
                  loading={isSubmitting}
                >
                  {isSubmitting ? "作成中..." : "会話を作成する"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
