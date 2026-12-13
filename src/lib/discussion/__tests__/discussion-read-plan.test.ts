import {
  createDiscussionReadPlan,
  type DiscussionReadTarget,
} from "@/lib/discussion/discussion-read-plan";
import type { NdkEventFilter } from "@/lib/nostr/discussion-ndk-gateway";

const strategy = {
  idleTimeoutMs: 100,
  hardTimeoutMs: 300,
  dedupWindowMs: 1_000,
};
const pubkey = "a".repeat(64);
const discussionId = `34550:${pubkey}:topic`;

const cases: Array<{
  target: DiscussionReadTarget;
  args: Parameters<typeof createDiscussionReadPlan>[2];
  filters: NdkEventFilter[];
}> = [
  {
    target: "discussion-meta",
    args: { authorPubkey: pubkey, dTag: "topic" },
    filters: [
      { kinds: [34550], authors: [pubkey], "#d": ["topic"], limit: 1 },
    ],
  },
  {
    target: "discussion-meta",
    args: {},
    filters: [{ kinds: [34550], authors: [], "#d": [], limit: 1 }],
  },
  {
    target: "discussion-evaluations",
    args: { postIds: ["p1", "p2"] },
    filters: [{ kinds: [7], "#e": ["p1", "p2"], limit: 100 }],
  },
  {
    target: "discussion-list",
    args: { authorPubkey: pubkey },
    filters: [{ kinds: [34550], authors: [pubkey], limit: 50 }],
  },
  {
    target: "discussion-edit",
    args: { authorPubkey: pubkey },
    filters: [{ kinds: [34550], authors: [pubkey], limit: 50 }],
  },
  {
    target: "discussion-approvals",
    args: { discussionId },
    filters: [{ kinds: [4550], "#a": [discussionId], limit: 50 }],
  },
];

describe("createDiscussionReadPlan", () => {
  it.each(cases)("creates the $target filters", ({ target, args, filters }) => {
    const plan = createDiscussionReadPlan(target, strategy, args);

    expect(plan.target).toBe(target);
    expect(plan.filters).toEqual(filters);
    expect(plan.idleTimeoutMs).toBe(strategy.idleTimeoutMs);
    expect(plan.hardTimeoutMs).toBe(strategy.hardTimeoutMs);
  });

  it("creates one multi-filter referenced-discussion plan from normalized references", () => {
    const plan = createDiscussionReadPlan("discussion-references", strategy, {
      references: [
        { authorPubkey: pubkey, dTag: "first" },
        { authorPubkey: "b".repeat(64), dTag: "second" },
      ],
    });

    expect(plan.filters).toEqual([
      { kinds: [34550], authors: [pubkey], "#d": ["first"], limit: 1 },
      { kinds: [34550], authors: ["b".repeat(64)], "#d": ["second"], limit: 1 },
    ]);
    expect(plan.idleTimeoutMs).toBe(strategy.idleTimeoutMs);
    expect(plan.hardTimeoutMs).toBe(strategy.hardTimeoutMs);
  });
});
