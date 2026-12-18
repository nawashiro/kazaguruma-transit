"use client";

// Force dynamic rendering to avoid SSR issues with AuthProvider
export const dynamic = "force-dynamic";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import PageHeader from "@/components/layouts/PageHeader";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/auth-context";
import {
  isDiscussionsEnabled,
  getNostrServiceConfig,
} from "@/lib/config/discussion-config";
import { PostPreview } from "@/components/discussion/PostPreview";
import { EvaluationComponent } from "@/components/discussion/EvaluationComponent";
import { DiscussionReadStatus } from "@/components/discussion/DiscussionReadStatus";
import { useDiscussionDetail } from "@/components/discussion/DiscussionDetailProvider";
import { createNostrService } from "@/lib/nostr/nostr-service";
import {
  combinePostsWithStats,
  validatePostForm,
  formatRelativeTime,
} from "@/lib/nostr/nostr-utils";
import { extractDiscussionFromNaddr } from "@/lib/nostr/naddr-utils";
import {
  evaluationService,
  EvaluationAnalysisResult,
} from "@/lib/evaluation/evaluation-service";
import Button from "@/components/ui/Button";
import type {
  PostEvaluation,
  PostFormData,
} from "@/types/discussion";
import { logger } from "@/utils/logger";
import { isTestMode } from "@/lib/test/test-data-loader";
import { buildLoginRoute } from "@/lib/navigation/auth-route";
import { getCurrentRoute } from "@/lib/navigation/current-route";
import { useSessionDraft } from "@/lib/forms/use-session-draft";
import { POST_CONTENT_MAX_LENGTH } from "@/lib/discussion/limits";
import RubyText from "@/lib/ruby/RubyText";

const nostrServiceConfig = getNostrServiceConfig();
const nostrService = createNostrService(nostrServiceConfig);

interface DiscussionPostDraft {
  content: string;
  busStopTag: string;
  selectedRoute: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isDiscussionPostDraft(value: unknown): value is DiscussionPostDraft {
  return (
    isRecord(value) &&
    typeof value.content === "string" &&
    typeof value.busStopTag === "string" &&
    typeof value.selectedRoute === "string"
  );
}

const EMPTY_DISCUSSION_POST_DRAFT: DiscussionPostDraft = {
  content: "",
  busStopTag: "",
  selectedRoute: "",
};

export default function DiscussionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const naddrParam = params.naddr as string;
  const discussionPostDraftKey =
    `kazaguruma:draft:discussion-post:${naddrParam}`;
  const { draft, setDraft, clearDraft } = useSessionDraft(
    discussionPostDraftKey,
    EMPTY_DISCUSSION_POST_DRAFT,
    isDiscussionPostDraft,
  );

  const [consensusTab, setConsensusTab] = useState<string>("group-consensus");
  const [optimisticEvaluations, setOptimisticEvaluations] = useState<PostEvaluation[]>([]);
  const [optimisticUserEvaluationIds, setOptimisticUserEvaluationIds] = useState<Set<string>>(new Set());
  const [analysisResult, setAnalysisResult] =
    useState<EvaluationAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const renderInlineLoading = (label: string) => (
    <div
      className="flex items-center gap-2 text-base text-base-content"
      role="status"
      aria-live="polite"
    >
      <div className="loading loading-spinner loading-sm" aria-hidden="true"></div>
      <p><RubyText>{label}</RubyText></p>
    </div>
  );

  const [showPreview, setShowPreview] = useState(false);
  const postForm: PostFormData = {
    content: draft.content,
    busStopTag: draft.busStopTag,
  };
  const selectedRoute = draft.selectedRoute;
  const [errors, setErrors] = useState<string[]>([]);
  const [busStops, setBusStops] = useState<
    { route: string; stops: string[] }[]
  >([]);

  const { user, signEvent } = useAuth();
  const detail = useDiscussionDetail();
  const discussion = detail.snapshot?.discussion ?? null;

  useEffect(() => {
    if (discussion?.title) {
      document.title = `${discussion.title} - 風ぐるま`;
    }
  }, [discussion?.title]);
  const posts = useMemo(() => detail.snapshot?.posts ?? [], [detail.snapshot?.posts]);
  const evaluations = useMemo(
    () => [...(detail.snapshot?.evaluations ?? []), ...optimisticEvaluations],
    [detail.snapshot?.evaluations, optimisticEvaluations],
  );
  const userEvaluations = useMemo(() => {
    const viewerEvaluations = evaluations.filter(
      (evaluation) => evaluation.evaluatorPubkey === user.pubkey,
    );
    return new Set([
      ...(detail.snapshot?.userEvaluationIds ?? []),
      ...viewerEvaluations.flatMap((evaluation) => [evaluation.id, evaluation.postId]),
      ...optimisticUserEvaluationIds,
    ]);
  }, [
    detail.snapshot?.userEvaluationIds,
    evaluations,
    optimisticUserEvaluationIds,
    user.pubkey,
  ]);
  const isDiscussionLoading = detail.state === "loading";
  const discussionCompletionReason =
    detail.completionReason ??
    (detail.state === "partial"
      ? "idle-timeout"
      : detail.state === "error"
        ? "hard-timeout"
        : detail.state === "ready"
          ? "eose"
          : null);
  const isPostsLoading = detail.state === "loading";
  const postsLoadError = detail.error;
  const contentCompletionReason =
    detail.completionReason ??
    (detail.state === "partial"
      ? "idle-timeout"
      : detail.state === "error"
        ? "hard-timeout"
        : detail.state === "ready"
          ? "eose"
          : null);
  const reloadContent = detail.reload;
  const addPost = detail.addPost;

  const discussionInfo = useMemo(() => {
    if (!naddrParam) return null;
    return extractDiscussionFromNaddr(naddrParam);
  }, [naddrParam]);

  const loadBusStops = useCallback(async () => {
    try {
      const response = await fetch("/api/bus-stops");
      const result = await response.json();

      if (result.success) {
        setBusStops(result.data);
      } else {
        logger.error("Failed to load bus stops:", result.error);
        setBusStops([]);
      }
    } catch (error) {
      logger.error("Failed to load bus stops:", error);
      setBusStops([]);
    }
  }, []);

  useEffect(() => {
    logger.log("discussion", discussion);
  }, [discussion]);

  useEffect(() => {
    if (!isDiscussionsEnabled() || !discussionInfo) return;
    void loadBusStops();
  }, [discussionInfo, loadBusStops]);

  const approvedPosts = useMemo(
    () => posts.filter((post) => post.approved && post.approvalState !== "unknown"),
    [posts],
  );

  const runConsensusAnalysis = useCallback(async () => {
    if (evaluations.length < 5 || approvedPosts.length < 2) {
      logger.log("コンセンサス分析をスキップ", {
        evaluations: evaluations.length,
        approvedPosts: approvedPosts.length,
        minRequired: { evaluations: 5, approvedPosts: 2 },
      });
      setAnalysisResult(null);
      return;
    }

    logger.log("コンセンサス分析開始", {
      evaluations: evaluations.length,
      approvedPosts: approvedPosts.length,
    });

    setIsAnalyzing(true);
    try {
      const result = await evaluationService.analyzeConsensus(
        evaluations,
        approvedPosts
      );
      setAnalysisResult(result);
    } catch (error) {
      logger.error("コンセンサス分析に失敗しました:", error);
      setAnalysisResult(null);
    } finally {
      setIsAnalyzing(false);
    }
  }, [evaluations, approvedPosts]);

  useEffect(() => {
    if (isPostsLoading) return;
    void runConsensusAnalysis();
  }, [isPostsLoading, runConsensusAnalysis]);

  const postsWithStats = useMemo(
    () => combinePostsWithStats(approvedPosts, evaluations),
    [approvedPosts, evaluations]
  );

  // Check for invalid naddr
  if (!discussionInfo) {
    return (
      <div className="py-8">
        <div>
          <PageHeader
            title="無効な会話URL"
            description="指定された会話URLが無効です。"
          />
          <Link
            href="/discussions"
            className="btn text-base btn-primary gap-0 rounded-full dark:rounded-sm"
          ><RubyText>会話一覧に戻る</RubyText></Link>
        </div>
      </div>
    );
  }

  if (!isDiscussionsEnabled()) {
    return (
      <div className="py-8">
        <PageHeader
          title="会話"
          description="この機能は現在利用できません。"
        />
      </div>
    );
  }

  const handlePostSubmit = async () => {
    if (!user.isLoggedIn || !discussion) {
      if (!user.isLoggedIn) {
        router.push(buildLoginRoute(getCurrentRoute()));
      }
      return;
    }

    if (isTestMode(discussionInfo.dTag)) {
      setErrors(["テストモードでは投稿できません"]);
      return;
    }

    const validationErrors = validatePostForm(postForm);
    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);
    setErrors([]);

    try {
      const eventTemplate = nostrService.createPostEvent(
        postForm.content.trim(),
        discussion.id,
        postForm.busStopTag || undefined
      );

      const signedEvent = await signEvent(eventTemplate);
      const published = await nostrService.publishSignedEvent(signedEvent);

      if (!published) {
        throw new Error("Failed to publish post to relays");
      }

      const newPost = {
        id: signedEvent.id,
        content: postForm.content.trim(),
        authorPubkey: user.pubkey || "",
        discussionId: discussion.id,
        busStopTag: postForm.busStopTag || undefined,
        createdAt: signedEvent.created_at,
        approved: false,
        approvedBy: [],
        approvedAt: undefined,
        event: signedEvent,
      };

      addPost(newPost);
      clearDraft();
      setShowPreview(false);
    } catch (error) {
      logger.error("Failed to submit post:", error);
      setErrors(["投稿の送信に失敗しました"]);
      setShowPreview(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEvaluate = async (postId: string, rating: "+" | "-") => {
    if (!user.isLoggedIn || !discussion) {
      if (!user.isLoggedIn) {
        router.push(buildLoginRoute(getCurrentRoute()));
      }
      return;
    }

    if (isTestMode(discussionInfo.dTag)) {
      return;
    }

    try {
      const eventTemplate = nostrService.createEvaluationEvent(
        postId,
        rating,
        discussion.id
      );

      const signedEvent = await signEvent(eventTemplate);
      const published = await nostrService.publishSignedEvent(signedEvent);

      if (!published) {
        throw new Error("Failed to publish evaluation to relays");
      }

      setOptimisticUserEvaluationIds((prev) => new Set([...prev, postId]));

      const newEvaluation: PostEvaluation = {
        id: signedEvent.id,
        postId,
        evaluatorPubkey: user.pubkey || "",
        rating,
        discussionId: discussion.id,
        createdAt: signedEvent.created_at,
        event: signedEvent,
      };

      setOptimisticEvaluations((prev) => [...prev, newEvaluation]);
    } catch (error) {
      logger.error("Failed to evaluate post:", error);
    }
  };

  const handleRouteSelect = (routeName: string) => {
    setDraft((prev) => ({
      ...prev,
      selectedRoute: routeName,
      busStopTag: "",
    }));
  };

  if (isDiscussionLoading) {
    return (
      <div className="py-8">
        <div role="status" aria-live="polite" className="space-y-4">
          <span className="sr-only">会話データを読み込み中...</span>
          <div className="animate-pulse space-y-4" aria-hidden="true">
            <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/3"></div>
            <div className="h-24 bg-gray-200 dark:bg-gray-700 rounded"></div>
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div
                  key={i}
                  className="h-16 bg-gray-200 dark:bg-gray-700 rounded"
                ></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!discussion) {
    if (detail.state === "error") {
      return (
        <div className="py-8">
          <div
            className="alert alert-error alert-soft text-base-content!"
            role="status"
            aria-live="polite"
          >
            <p><RubyText>{detail.error ?? "会話データの取得に失敗しました。"}</RubyText></p>
            <button
              type="button"
              className="btn text-base btn-outline gap-0 min-h-[44px] rounded-full dark:rounded-sm"
              onClick={() => void detail.reload()}
            ><RubyText>再読み込み</RubyText></button>
          </div>
        </div>
      );
    }
    if (
      discussionCompletionReason === "idle-timeout" ||
      discussionCompletionReason === "hard-timeout" ||
      discussionCompletionReason === "cancelled"
    ) {
      return (
        <div className="py-8">
          <div
            className="alert alert-warning alert-soft text-base-content! mb-4"
            role="status"
            aria-live="polite"
          >
            <p>
              <RubyText>会話データの取得に時間がかかっています（{discussionCompletionReason}）。
              受信待機中または relay 応答遅延の可能性があります。
            </RubyText></p>
          </div>
          <button
            type="button"
            className="btn text-base btn-outline gap-0 rounded-full dark:rounded-sm"
            onClick={() => window.location.reload()}
          ><RubyText>再読み込み</RubyText></button>
        </div>
      );
    }

    return (
      <div className="py-8">
        <div>
          <PageHeader title="会話が見つかりません" />
          <Link
            href="/discussions"
            className="btn text-base btn-primary gap-0 rounded-full dark:rounded-sm"
          ><RubyText>会話一覧に戻る</RubyText></Link>
        </div>
      </div>
    );
  }

    return (
      <div className="py-8">
      {/* タブナビゲーションはlayout.tsxに移動 */}

      <DiscussionReadStatus
        isLoading={isPostsLoading}
        completionReason={contentCompletionReason}
        hasData={posts.length > 0}
        onReload={() => void reloadContent()}
      />

      <div className="space-y-8">
          <div className="space-y-6">
            <section aria-labelledby="evaluation-heading">
              {isPostsLoading
                ? renderInlineLoading("評価データを読み込み中...")
                : postsLoadError ? (
                  <div
                    className="alert alert-error alert-soft text-base-content!"
                    role="status"
                    aria-live="polite"
                  >
                    <p><RubyText>{postsLoadError}</RubyText></p>
                    <button
                      type="button"
                      className="btn text-base btn-outline gap-0 min-h-[44px] rounded-full dark:rounded-sm"
                      onClick={() => void reloadContent()}
                    ><RubyText>再読み込み</RubyText></button>
                  </div>
                ) : (
                  <EvaluationComponent
                    posts={postsWithStats}
                    onEvaluate={handleEvaluate}
                    userEvaluations={userEvaluations}
                    isRandomOrder={true}
                  />
                )}
            </section>

            <section aria-labelledby="opinion-groups-heading">
              <h2
                id="opinion-groups-heading"
                className="text-xl font-semibold mb-4"
              >
                <RubyText>意見グループ
              </RubyText></h2>

              <p className="text-base-content mb-4">
                <RubyText>投票を統計処理して、意見はグループ分けされます。どのグループでも共通した意見が評価されます。
              </RubyText></p>

              {isPostsLoading ? (
                renderInlineLoading("分析データを読み込み中...")
              ) : postsLoadError ? (
                <div
                  className="alert alert-error alert-soft text-base-content!"
                  role="status"
                  aria-live="polite"
                >
                  <p><RubyText>{postsLoadError}</RubyText></p>
                </div>
              ) : (
                <>
                  {isAnalyzing && (
                    <div className="flex items-center justify-center p-4 mb-4">
                      <div className="loading loading-spinner loading-md mr-2"></div>
                      <p className="text-base text-base-content">
                        <RubyText>コンセンサス分析中...
                      </RubyText></p>
                    </div>
                  )}

                  {analysisResult && !isAnalyzing ? (
                    <>
                      <div
                        className="flex flex-row flex-wrap gap-2 mb-4"
                        role="tablist"
                        aria-label="意見タブ"
                      >
                        <button
                          className={`btn text-base border px-3 py-1 h-auto min-h-0 rounded-md font-medium gap-0 ${
 consensusTab === "group-consensus"
 ? "btn-primary border-primary text-primary-content"
 : "btn-outline hover:border-primary/50 hover:bg-primary/5"
 }`}
                          onClick={() => setConsensusTab("group-consensus")}
                          role="tab"
                          aria-selected={consensusTab === "group-consensus"}
                          aria-label="共通の意見タブ"
                        ><RubyText>共通の意見</RubyText></button>
                        {analysisResult.groupRepresentativeComments.map(
                          (group, index) => (
                            <button
                              key={group.groupId}
                              className={`btn text-base border px-3 py-1 h-auto min-h-0 rounded-md font-medium gap-0 ${
                                consensusTab ===
                                `group-${String.fromCharCode(97 + index)}`
                                  ? "btn-primary border-primary text-primary-content"
                                  : "btn-outline hover:border-primary/50 hover:bg-primary/5"
                              }`}
                              onClick={() =>
                                setConsensusTab(
                                  `group-${String.fromCharCode(97 + index)}`
                                )
                              }
                              role="tab"
                              aria-selected={
                                consensusTab ===
                                `group-${String.fromCharCode(97 + index)}`
                              }
                              aria-label={`グループ ${String.fromCharCode(
                                65 + index
                              )}タブ`}
                            >
                              <RubyText>
                                グループ {String.fromCharCode(65 + index)}
                              </RubyText>
                            </button>
                          )
                        )}
                      </div>

                      {consensusTab === "group-consensus" ? (
                        <div className="space-y-4">
                          {analysisResult.groupAwareConsensus.length > 0 ? (
                            analysisResult.groupAwareConsensus
                              .slice(0, 5)
                              .map((item) => (
                                <div
                                  key={item.postId}
                                  className="card bg-base-100 shadow-sm border border-gray-200 dark:border-gray-700 break-all"
                                >
                                  <div className="card-body p-4">
                                    <div className="flex items-start justify-between mb-2">
                                      <span className="badge badge-primary badge-md"><RubyText>{item.overallAgreePercentage}%の人が賛成</RubyText></span>
                                    </div>
                                    {item.post?.busStopTag && (
                                      <div className="mb-2">
                                        <span className="badge badge-outline badge-md"><RubyText>{item.post.busStopTag}</RubyText></span>
                                      </div>
                                    )}
                                    <div className="prose prose-sm dark:prose-invert max-w-none">
                                      {item.post?.content ? (
                                        item.post.content
                                          .split("\n")
                                          .map((line, i) => (
                                            <p key={i} className="mb-1 last:mb-0">
                                              {line || "\u00A0"}
                                            </p>
                                          ))
                                      ) : (
                                        <p className="text-base-content">
                                          コンテンツがありません
                                        </p>
                                      )}
                                    </div>
                                    <div className="text-base-content mt-2">
                                      {formatRelativeTime(
                                        item.post?.createdAt || 0
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ))
                          ) : (
                            <p className="text-base-content">
                              <RubyText>コンセンサス意見がありません。
                            </RubyText></p>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {(() => {
                            const groupIndex =
                              consensusTab.charCodeAt(consensusTab.length - 1) - 97;
                            const group =
                              analysisResult.groupRepresentativeComments[
                                groupIndex
                              ];
                            return group?.comments.length > 0 ? (
                              group.comments.map((item) => (
                                <div
                                  key={item.postId}
                                  className="card bg-base-100 shadow-sm border border-gray-200 dark:border-gray-700 break-all"
                                >
                                  <div className="card-body p-4">
                                    <div className="flex items-start justify-between mb-2">
                                      <div className="flex gap-2">
                                        {item.voteType == "agree" ? (
                                          <span className="badge badge-primary badge-md"><RubyText>{String.fromCharCode(65 + groupIndex)}
                                            のうち
                                            {Math.round(item.agreeRatio * 100)}
                                            %が賛成</RubyText></span>
                                        ) : (
                                          <span className="badge badge-warning badge-md"><RubyText>{String.fromCharCode(65 + groupIndex)}
                                            のうち
                                            {Math.round(item.disagreeRatio * 100)}
                                            %が反対</RubyText></span>
                                        )}
                                      </div>
                                    </div>
                                    {item.post?.busStopTag && (
                                      <div className="mb-2">
                                        <span className="badge badge-outline badge-md"><RubyText>{item.post.busStopTag}</RubyText></span>
                                      </div>
                                    )}
                                    <div className="prose prose-sm dark:prose-invert max-w-none">
                                      {item.post?.content ? (
                                        item.post.content
                                          .split("\n")
                                          .map((line, i) => (
                                            <p key={i} className="mb-1 last:mb-0">
                                              {line || "\u00A0"}
                                            </p>
                                          ))
                                      ) : (
                                        <p className="text-base-content">
                                          コンテンツがありません
                                        </p>
                                      )}
                                    </div>
                                    <div className="text-base-content mt-2">
                                      {formatRelativeTime(
                                        item.post?.createdAt || 0
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ))
                            ) : (
                              <p className="text-base-content">
                                <RubyText>このグループの代表的意見がありません。
                              </RubyText></p>
                            );
                          })()}
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-base-content">
                      <RubyText>分析された投稿がまだありません。</RubyText>
                    </p>
                  )}
                </>
              )}
            </section>
          </div>

          <section aria-labelledby="new-post-heading">
              <h2
                id="new-post-heading"
                className="text-xl font-semibold mb-4"
              >
                <RubyText>新しい投稿
              </RubyText></h2>
              <p className="text-base text-base-content mb-4">
                <RubyText>不足している論点や、課題へのアイデアを投稿してください。
              </RubyText></p>

              <div className="card bg-base-100 shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="card-body">
                  {!showPreview ? (
                    <div className="space-y-4">
                      <div>
                        <label
                          htmlFor="post-content"
                          className="label"
                        >
                          <RubyText><span className="label-text">投稿内容 *</span>
                        </RubyText></label>
                        <textarea
                          id="post-content"
                          value={postForm.content}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              content: e.target.value,
                            }))
                          }
                          className="textarea w-full h-32"
                          placeholder="例「はじめての方へ」の説明が読みにくいです。段落を風ぐるま自体の説明と、サイトの説明で分けるのはどうでしょう。"
                          required
                          disabled={isSubmitting}
                          maxLength={POST_CONTENT_MAX_LENGTH}
                          autoComplete="off"
                        />
                        <div className="text-base-content mt-1">
                          {postForm.content.length}/{POST_CONTENT_MAX_LENGTH}
                          <RubyText>文字</RubyText>
                        </div>
                      </div>

                      <div>
                        <p className="mb-2 text-base font-medium">
                          <RubyText>バス停タグ（任意）</RubyText>
                        </p>

                        <div className="space-y-2">
                          <label htmlFor="post-route-select" className="label">
                            <RubyText><span className="label-text">ルート</span></RubyText>
                          </label>
                          <select
                            id="post-route-select"
                            value={selectedRoute}
                            onChange={(e) => handleRouteSelect(e.target.value)}
                            className="select w-full"
                            disabled={isSubmitting}
                            autoComplete="off"
                          >
                            <option value="">ルートを選択してください</option>
                            {busStops.map((route) => (
                              <option key={route.route} value={route.route}>
                                {route.route}
                              </option>
                            ))}
                          </select>

                          {selectedRoute && (
                            <>
                              <label htmlFor="post-bus-stop-select" className="label">
                                <RubyText><span className="label-text">バス停</span></RubyText>
                              </label>
                              <select
                                id="post-bus-stop-select"
                                value={postForm.busStopTag}
                                onChange={(e) =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    busStopTag: e.target.value,
                                  }))
                                }
                                className="select w-full"
                                disabled={isSubmitting}
                                autoComplete="off"
                              >
                                <option value="">バス停を選択してください</option>
                                {busStops
                                  .find((route) => route.route === selectedRoute)
                                  ?.stops.map((stop) => (
                                    <option key={stop} value={stop}>
                                      {stop}
                                    </option>
                                  ))}
                              </select>
                            </>
                          )}
                        </div>
                      </div>

                      {errors.length > 0 && (
                        <div
                          className="alert alert-error alert-soft text-base-content!"
                          role="alert"
                          aria-live="assertive"
                        >
                          <ul className="text-base">
                            {errors.map((error, index) => (
                              <li key={index}>{error}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <Button
                        onClick={() => setShowPreview(true)}
                        fullWidth
                        disabled={!postForm.content.trim()}
                      >
                        プレビュー
                      </Button>
                    </div>
                  ) : (
                    <PostPreview
                      content={postForm.content}
                      busStopTag={postForm.busStopTag}
                      onConfirm={handlePostSubmit}
                      onCancel={() => setShowPreview(false)}
                      isLoading={isSubmitting}
                    />
                  )}
                </div>
              </div>
          </section>
        </div>

    </div>
  );
}
