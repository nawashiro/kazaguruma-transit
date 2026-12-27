jest.mock("server-only", () => ({}), { virtual: true });

import {
  createDiscussionTools,
  type DiscussionReadDependencies,
} from "../tools/discussions";
import { buildDiscussionNaddr } from "@/lib/nostr/naddr-utils";
import type { DiscussionModerationSnapshot } from "@/lib/discussion/discussion-moderation-snapshot";
import type { Event } from "@/lib/nostr/nostr-service";
import type { DiscussionManagementReadResult } from "@/lib/discussion/discussion-management-read-coordinator";
import type { DiscussionDetailReadResult } from "@/lib/discussion/discussion-detail-read-coordinator";

const APP_URL = "https://kazaguruma-transit.nawashiro.dev";
const ADMIN_PUBKEY = "a".repeat(64);
const BUS_STOP_DISCUSSION_ID = `34550:${ADMIN_PUBKEY}:bus-stops`;
const LIST_NADDR_IDENTIFIER = "discussion-list";

function makeEvent(overrides: Partial<Event> & { id: string; kind: number }): Event {
  return {
    pubkey: ADMIN_PUBKEY,
    created_at: 1_700_000_000,
    content: "",
    sig: "sig",
    tags: [],
    ...overrides,
  };
}

const SNAPSHOT: DiscussionModerationSnapshot = {
  primaryEvents: [],
  moderatorRequestEvents: [],
  approvalEvents: [],
  relayUrls: ["wss://r1.example", "wss://r2.example"],
  initialRelayUrls: ["wss://r1.example"],
  attemptedRelayUrls: ["wss://r1.example"],
  nextRelayUrls: [],
  successfulRelayUrls: ["wss://r1.example"],
  completionReason: "eose",
  approvalState: "approved",
};

function baseDeps(overrides: Partial<DiscussionReadDependencies> = {}): DiscussionReadDependencies {
  return {
    enabled: true,
    appUrl: APP_URL,
    config: {
      busStopDiscussionId: BUS_STOP_DISCUSSION_ID,
      discussionListNaddr: `naddr1qvzqqqyx7cpz${ADMIN_PUBKEY}qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq${LIST_NADDR_IDENTIFIER}`,
      relays: [
        { url: "wss://r1.example", read: true, write: false },
        { url: "wss://r2.example", read: true, write: false },
      ],
    },
    readBusStopSnapshot: jest.fn().mockResolvedValue(SNAPSHOT),
    projectBusStop: jest.fn().mockImplementation(() => ({
      posts: [],
      topPostsByStop: new Map([
        [
          "えみふる",
          {
            id: "post-1",
            content: "えみふるから乗る時は係員に声をかけてください。",
            authorPubkey: "b".repeat(64),
            discussionId: BUS_STOP_DISCUSSION_ID,
            busStopTag: "えみふる",
            createdAt: 1_700_000_000,
            approved: true,
            evaluationStats: { positive: 3, negative: 1, total: 4, score: 0.5 },
          },
        ],
      ]),
      evaluations: [],
    })),
    readEvaluations: jest.fn().mockResolvedValue([]),
    readDiscussions: jest.fn(),
    readDiscussionsById: jest.fn(),
    waitCapMs: 100,
    ...overrides,
  };
}

function managementResult(partial = false): DiscussionManagementReadResult {
  const discussion = {
    id: `34550:${ADMIN_PUBKEY}:list`,
    dTag: "list",
    title: "意見交換",
    description: "説明",
    moderators: [],
    authorPubkey: ADMIN_PUBKEY,
    createdAt: 1_700_000_000,
    event: makeEvent({ id: "list-event", kind: 34550 }),
  };
  return {
    state: partial ? "partial" : "ready",
    error: null,
    completionReason: partial ? "idle-timeout" : "eose",
    relayProvenance: {
      successfulRelayUrlsByPhase: { metadata: ["wss://r1.example"] },
    },
    snapshot: {
      listDiscussion: discussion,
      listingPosts: [
        {
          id: "listing-post",
          content: "掲載の投稿",
          authorPubkey: ADMIN_PUBKEY,
          discussionId: discussion.id,
          createdAt: 1_700_000_100,
          approved: true,
          approvalState: "approved",
          event: makeEvent({
            id: "listing-post",
            kind: 1,
            tags: [["q", discussion.id]],
          }),
        },
      ],
      listingApprovals: [],
      referencedDiscussions: [discussion],
      moderatorRequests: [],
    },
  };
}

function detailResult(partial = false): DiscussionDetailReadResult {
  const discussion = {
    id: `34550:${ADMIN_PUBKEY}:topic`,
    dTag: "topic",
    title: "停留所の意見",
    description: "説明",
    moderators: [],
    authorPubkey: ADMIN_PUBKEY,
    createdAt: 1_700_000_000,
    event: makeEvent({ id: "topic-event", kind: 34550 }),
  };
  return {
    state: partial ? "partial" : "ready",
    error: null,
    completionReason: partial ? "hard-timeout" : "eose",
    relayProvenance: {
      successfulRelayUrlsByPhase: { content: ["wss://r1.example"] },
    },
    snapshot: {
      discussion,
      posts: [
        {
          id: "p1",
          content: "座席が広いです",
          authorPubkey: "c".repeat(64),
          discussionId: discussion.id,
          busStopTag: "えみふる",
          createdAt: 1_700_000_050,
          approved: true,
          approvalState: "approved",
          event: makeEvent({ id: "p1", kind: 1111 }),
        },
        {
          id: "p2",
          content: "未承認の投稿",
          authorPubkey: "d".repeat(64),
          discussionId: discussion.id,
          createdAt: 1_700_000_060,
          approved: false,
          approvalState: "unapproved",
          event: makeEvent({ id: "p2", kind: 1111 }),
        },
      ],
      approvals: [],
      moderatorRequests: [],
      evaluations: [
        {
          id: "e1",
          postId: "p1",
          evaluatorPubkey: "e".repeat(64),
          rating: "+",
          discussionId: discussion.id,
          createdAt: 1_700_000_070,
          event: makeEvent({ id: "e1", kind: 7 }),
        },
      ],
      userEvaluationIds: new Set(),
      relayProvenance: {
        successfulRelayUrlsByPhase: { content: ["wss://r1.example"] },
      },
    },
  };
}

describe("Nostrのコミュニティ情報ツール", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("discussions.enabledが偽なら空の結果と理由を返す", async () => {
    const deps = baseDeps({ enabled: false });
    const tools = createDiscussionTools(deps);

    const advice = await tools.getBusStopAdvice({ stops: ["えみふる"] });
    const list = await tools.listDiscussions();
    const discussion = await tools.getDiscussion({
      naddr: buildDiscussionNaddr(ADMIN_PUBKEY, "topic"),
    });

    expect(advice.advice).toEqual([]);
    expect(advice.reason).toMatch(/無効/u);
    expect(list.discussions).toEqual([]);
    expect(list.reason).toMatch(/無効/u);
    expect(discussion.posts).toEqual([]);
    expect(discussion.reason).toMatch(/無効/u);
    expect(deps.readBusStopSnapshot).not.toHaveBeenCalled();
  });

  it("停留所のアドバイスを取得状況とURL付きで返す", async () => {
    const deps = baseDeps();
    const tools = createDiscussionTools(deps);

    const output = await tools.getBusStopAdvice({ stops: ["えみふる"] });

    expect(deps.readBusStopSnapshot).toHaveBeenCalledWith(["えみふる"]);
    expect(deps.readEvaluations).toHaveBeenCalledTimes(1);
    expect(output).toEqual(
      expect.objectContaining({
        url: `${APP_URL}/discussions`,
        fetchedAt: expect.any(String),
        relays: ["wss://r1.example"],
        complete: true,
      }),
    );
    expect(output.advice).toEqual([
      {
        stop: "えみふる",
        content: "えみふるから乗る時は係員に声をかけてください。",
        evaluationStats: { positive: 3, negative: 1, total: 4, score: 0.5 },
        url: expect.stringContaining(`${APP_URL}/discussions/naddr1`),
      },
    ]);
  });

  it("停留所が空ならエラーにする", async () => {
    const tools = createDiscussionTools(baseDeps());

    await expect(tools.getBusStopAdvice({ stops: [] })).rejects.toThrow(/停留所/u);
    await expect(tools.getBusStopAdvice({ stops: ["  "] })).rejects.toThrow(
      /停留所/u,
    );
  });

  it("部分取得のときはcomplete=falseと理由、取得元リレーを返す", async () => {
    const deps = baseDeps({
      readBusStopSnapshot: jest.fn().mockResolvedValue({
        ...SNAPSHOT,
        completionReason: "idle-timeout",
        approvalState: "unknown",
        successfulRelayUrls: ["wss://r1.example"],
      }),
    });
    const tools = createDiscussionTools(deps);

    const output = await tools.getBusStopAdvice({ stops: ["えみふる"] });

    expect(output.complete).toBe(false);
    expect(output.reason).toBe("idle-timeout");
    expect(output.relays).toEqual(["wss://r1.example"]);
  });

  it("2回目のアドバイスは期限内ならキャッシュから返す", async () => {
    const deps = baseDeps();
    const tools = createDiscussionTools(deps);

    const first = await tools.getBusStopAdvice({ stops: ["えみふる"] });
    const second = await tools.getBusStopAdvice({ stops: ["えみふる"] });

    expect(deps.readBusStopSnapshot).toHaveBeenCalledTimes(1);
    expect(second).toEqual(
      expect.objectContaining({ fetchedAt: first.fetchedAt }),
    );
  });

  it("意見交換の一覧を、承認済みの意見交換だけに絞って返す", async () => {
    const deps = baseDeps({
      readDiscussions: jest.fn().mockResolvedValue(managementResult()),
    });
    const tools = createDiscussionTools(deps);

    const output = await tools.listDiscussions();

    expect(output).toEqual(
      expect.objectContaining({
        url: `${APP_URL}/discussions`,
        fetchedAt: expect.any(String),
        relays: ["wss://r1.example"],
        complete: true,
        discussions: [
          expect.objectContaining({
            title: "意見交換",
            description: "説明",
            url: expect.stringContaining(`${APP_URL}/discussions/naddr1`),
          }),
        ],
      }),
    );
  });

  it("意見交換の一覧が部分取得ならcomplete=falseと理由を返す", async () => {
    const deps = baseDeps({
      readDiscussions: jest.fn().mockResolvedValue(managementResult(true)),
    });
    const tools = createDiscussionTools(deps);

    const output = await tools.listDiscussions();

    expect(output.complete).toBe(false);
    expect(output.reason).toBe("idle-timeout");
  });

  it("意見交換のスレッドを承認済み投稿と評価だけに絞って返す", async () => {
    const deps = baseDeps({
      readDiscussionsById: jest.fn().mockResolvedValue(detailResult()),
    });
    const tools = createDiscussionTools(deps);

    const output = await tools.getDiscussion({
      naddr: buildDiscussionNaddr(ADMIN_PUBKEY, "topic"),
    });

    expect(output).toEqual(
      expect.objectContaining({
        url: expect.stringContaining(`${APP_URL}/discussions/`),
        fetchedAt: expect.any(String),
        complete: true,
        title: "停留所の意見",
        description: "説明",
        posts: [
          expect.objectContaining({
            id: "p1",
            content: "座席が広いです",
            authorPubkey: "c".repeat(64),
            createdAt: 1_700_000_050,
            evaluationStats: { positive: 1, negative: 0, total: 1, score: 1 },
          }),
        ],
      }),
    );
    expect(output.posts).toHaveLength(1);
  });

  it("不正なnaddrはエラーにする", async () => {
    const tools = createDiscussionTools(baseDeps());

    await expect(tools.getDiscussion({ naddr: "not-an-naddr" })).rejects.toThrow(
      /naddr/u,
    );
  });
});
