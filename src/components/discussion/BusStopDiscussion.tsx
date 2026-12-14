"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/auth-context";
import { PostPreview } from "./PostPreview";
import Button from "@/components/ui/Button";
import { EvaluationComponent } from "./EvaluationComponent";
import { createNostrService } from "@/lib/nostr/nostr-service";
import {
  getDiscussionConfig,
  isDiscussionsEnabled,
} from "@/lib/config/discussion-config";
import { useBusStopModeration } from "./useBusStopModeration";
import { DiscussionReadStatus } from "./DiscussionReadStatus";
import { combinePostsWithStats, parseEvaluationEvent, validatePostForm } from "@/lib/nostr/nostr-utils";
import type {
  DiscussionPost,
  PostEvaluation,
  PostFormData,
} from "@/types/discussion";
import { projectBusStopSnapshot } from "@/lib/discussion/bus-stop-projection";
import { logger } from "@/utils/logger";
import { buildLoginRoute } from "@/lib/navigation/auth-route";
import { getCurrentRoute } from "@/lib/navigation/current-route";
import { useSessionDraft } from "@/lib/forms/use-session-draft";
import { POST_CONTENT_MAX_LENGTH } from "@/lib/discussion/limits";
import RubyText from "@/lib/ruby/RubyText";

interface BusStopDiscussionProps {
  busStops: string[];
  className?: string;
}

type BusStopPostDraft = Required<PostFormData>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isBusStopPostDraft(value: unknown): value is BusStopPostDraft {
  return (
    isRecord(value) &&
    typeof value.content === "string" &&
    typeof value.busStopTag === "string"
  );
}

export function BusStopDiscussion({
  busStops,
  className = "",
}: BusStopDiscussionProps) {
  const [posts, setPosts] = useState<DiscussionPost[]>([]);
  const [evaluations, setEvaluations] = useState<PostEvaluation[]>([]);
  const [userEvaluations, setUserEvaluations] = useState<Set<string>>(
    new Set()
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();
  const [showPreview, setShowPreview] = useState(false);
  const busStopPostDraftKey =
    `kazaguruma:draft:bus-stop-post:${busStops.join(",")}`;
  const initialBusStopTag = busStops[0] || "";
  const initialBusStopPostDraft = useMemo<BusStopPostDraft>(
    () => ({
      content: "",
      busStopTag: initialBusStopTag,
    }),
    [initialBusStopTag],
  );
  const { draft: postForm, setDraft, clearDraft } = useSessionDraft(
    busStopPostDraftKey,
    initialBusStopPostDraft,
    isBusStopPostDraft,
  );
  const [errors, setErrors] = useState<string[]>([]);

  const { user, signEvent } = useAuth();
  const config = useMemo(() => getDiscussionConfig(), []);
  const discussionsEnabled = useMemo(() => isDiscussionsEnabled(), []);
  const nostrService = useMemo(
    () =>
      createNostrService({
        relays: config.relays,
        defaultTimeout: 5000,
      }),
    [config.relays]
  );
  const { snapshot, isLoading: isStreamLoading, error: streamError, reload } =
    useBusStopModeration(busStops);

  const updateFromSnapshot = useCallback(async () => {
    if (!snapshot) {
      setPosts([]);
      return;
    }
    const projection = projectBusStopSnapshot({ primaryEvents: snapshot.primaryEvents, approvalEvents: snapshot.approvalEvents, busStops, approvalState: snapshot.approvalState });
    setPosts(projection.posts);
    const approvedPostIds = projection.posts.map((post) => post.id);
    if (approvedPostIds.length === 0) {
      setEvaluations([]);
      return;
    }
    const evaluationEvents = await nostrService.getEvaluationsForPosts(approvedPostIds);
    setEvaluations(evaluationEvents.map(parseEvaluationEvent).filter((evaluation): evaluation is PostEvaluation => evaluation !== null));
  }, [busStops, nostrService, snapshot]);

  const loadUserEvaluations = useCallback(async () => {
    if (!user.pubkey) return;

    try {
      const userEvals = await nostrService.getEvaluations(user.pubkey);
      const evalPostIds = new Set(
        userEvals
          .map((e) => e.tags.find((t) => t[0] === "e")?.[1])
          .filter((id): id is string => Boolean(id))
      );
      setUserEvaluations(evalPostIds);
    } catch (error) {
      logger.error("Failed to load user evaluations:", error);
    }
  }, [user.pubkey, nostrService]);

  useEffect(() => {
    if (discussionsEnabled) void updateFromSnapshot();
  }, [discussionsEnabled, updateFromSnapshot]);

  useEffect(() => {
    if (user.pubkey) {
      loadUserEvaluations();
    }
  }, [user.pubkey, loadUserEvaluations]);

  const handlePostSubmit = async () => {
    if (!user.isLoggedIn) {
      router.push(buildLoginRoute(getCurrentRoute()));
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
        config.busStopDiscussionId,
        postForm.busStopTag
      );

      const signedEvent = await signEvent(eventTemplate);
      const published = await nostrService.publishSignedEvent(signedEvent);

      if (!published) {
        throw new Error("Failed to publish post to relays");
      }

      clearDraft();
      setShowPreview(false);
      reload();
    } catch (error) {
      logger.error("Failed to submit post:", error);
      setErrors(["投稿の送信に失敗しました"]);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEvaluate = async (postId: string, rating: "+" | "-") => {
    if (!user.isLoggedIn) {
      router.push(buildLoginRoute(getCurrentRoute()));
      return;
    }

    try {
      const eventTemplate = nostrService.createEvaluationEvent(
        postId,
        rating,
        config.busStopDiscussionId
      );

      const signedEvent = await signEvent(eventTemplate);
      const published = await nostrService.publishSignedEvent(signedEvent);

      if (!published) {
        throw new Error("Failed to publish evaluation to relays");
      }

      setUserEvaluations((prev) => new Set([...prev, postId]));
      reload();
    } catch (error) {
      logger.error("Failed to evaluate post:", error);
    }
  };

  if (!discussionsEnabled || busStops.length === 0) {
    return null;
  }

  const postsWithStats = combinePostsWithStats(posts, evaluations);
  const isApprovalCheckPending =
    snapshot?.approvalState === "unknown" && snapshot.primaryEvents.length > 0;

  const safeClassName =
    className === "border-t border-gray-200 dark:border-gray-700 pt-8"
      ? "border-t border-gray-200 dark:border-gray-700 pt-8"
      : "";

  return (
    <div className={`space-y-6 ${safeClassName}`}>
      {/* Evaluation component */}
      <DiscussionReadStatus
        isLoading={isStreamLoading}
        completionReason={snapshot?.completionReason ?? null}
        hasData={Boolean(snapshot?.primaryEvents.length)}
        approvalState={isApprovalCheckPending ? "unknown" : undefined}
        onReload={reload}
      />
      {postsWithStats.length > 0 && (
        <div>
          <EvaluationComponent
            posts={postsWithStats}
            onEvaluate={handleEvaluate}
            userEvaluations={userEvaluations}
            isRandomOrder={true}
            title="このアドバイスは役に立ちますか？"
          />
        </div>
      )}

      {/* Post form */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
        <h3 className="text-lg font-medium mb-4"><RubyText>利用者へのアドバイスを投稿</RubyText></h3>
        {streamError && (
          <div className="alert alert-error alert-soft text-base-content! mb-3" role="alert">
            <p><RubyText>{streamError}</RubyText></p>
          </div>
        )}
        {errors.length > 0 && (
          <div className="alert alert-error alert-soft text-base-content!" role="alert" aria-live="assertive">
            <ul className="text-base">
              {errors.map((error, index) => (
                <li key={index}>{error}</li>
              ))}
            </ul>
          </div>
        )}
        {!isStreamLoading && !streamError && postsWithStats.length === 0 && !isApprovalCheckPending && (
          <p className="text-base text-base-content mb-3">
            <RubyText>承認済みの投稿はまだありません。
          </RubyText></p>
        )}

        {!showPreview ? (
          <div className="space-y-4">
            <div>
              <label htmlFor="post-content" className="label">
                <span className="label-text"><RubyText>投稿内容 *</RubyText></span>
              </label>
              <textarea
                id="post-content"
                value={postForm.content}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    content: e.target.value,
                  }))
                }
                className="textarea w-full h-24"
                placeholder="このバス停での体験など、アドバイスを投稿してください"
                required
                disabled={isSubmitting}
                maxLength={POST_CONTENT_MAX_LENGTH}
              />
              <div className="text-base-content mt-1">
                <RubyText><RubyText>{postForm.content.length}/{POST_CONTENT_MAX_LENGTH}文字</RubyText>
              </RubyText></div>
            </div>

            <div>
              <label htmlFor="bus-stop-tag" className="label">
                <span className="label-text"><RubyText>バス停 *</RubyText></span>
              </label>
              <select
                id="bus-stop-tag"
                value={postForm.busStopTag}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    busStopTag: e.target.value,
                  }))
                }
                className="select w-full"
                required
                disabled={isSubmitting}
              >
                {busStops.map((stop) => (
                  <option key={stop} value={stop}>
                    {stop}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-2">
              <Button
                onClick={() => setShowPreview(true)}
                className="flex-1"
                disabled={!postForm.content.trim() || isSubmitting}
              >
                プレビュー
              </Button>
            </div>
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
  );
}
