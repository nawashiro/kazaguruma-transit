import { naddrEncode } from "../naddr-utils";
import {
  isModeratorRequestEvent,
  parsePostEvent,
  parseApprovalEvent,
  parseEvaluationEvent,
  validatePostForm,
} from "../nostr-utils";

jest.mock("@/utils/logger", () => ({
  logger: {
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

describe("nostr-utils discussion id normalization", () => {
  const discussionPointer = {
    kind: 34550,
    pubkey:
      "c98215056966766d3aafb43471cc72d59a9dfd2885aad27a33da31685f7cfef8",
    identifier: "bus-stop-chat",
  };
  const discussionId = `34550:${discussionPointer.pubkey}:${discussionPointer.identifier}`;
  const discussionNaddr = naddrEncode(discussionPointer);

  it("does not parse moderator requests as discussion posts", () => {
    const event = {
      id: "moderator-request-1",
      kind: 1111,
      pubkey: "applicant",
      content: "please add me",
      created_at: 100,
      tags: [["a", discussionNaddr], ["t", "moderator-request"]],
      sig: "sig",
    };

    expect(isModeratorRequestEvent(event)).toBe(true);
    expect(parsePostEvent(event as any)).toBeNull();
  });

  it("parsePostEvent normalizes naddr discussion tag", () => {
    const event = {
      id: "post-1",
      kind: 1111,
      pubkey: "author",
      content: "hello",
      created_at: 100,
      tags: [["a", discussionNaddr]],
      sig: "sig",
    };

    const parsed = parsePostEvent(event as any);

    expect(parsed?.discussionId).toBe(discussionId);
  });

  it("parsePostEvent rejects invalid discussion tag", () => {
    const event = {
      id: "post-2",
      kind: 1,
      pubkey: "author",
      content: "hello",
      created_at: 100,
      tags: [["a", `34550:${discussionPointer.pubkey}:naddr1invalid`]],
      sig: "sig",
    };

    const parsed = parsePostEvent(event as any);

    expect(parsed).toBeNull();
  });

  it("parseApprovalEvent normalizes naddr discussion tag", () => {
    const event = {
      id: "approval-1",
      kind: 4550,
      pubkey: "moderator",
      content: "",
      created_at: 100,
      tags: [
        ["a", discussionNaddr],
        ["e", "post-1"],
        ["p", "author"],
      ],
      sig: "sig",
    };

    const parsed = parseApprovalEvent(event as any);

    expect(parsed?.discussionId).toBe(discussionId);
  });

  it("parseEvaluationEvent reads minus as a negative rating and rejects empty content", () => {
    const base = {
      id: "eval-2",
      kind: 7,
      pubkey: "evaluator",
      created_at: 101,
      tags: [
        ["e", "post-1"],
        ["a", discussionId],
      ],
      sig: "sig",
    };

    expect(parseEvaluationEvent({ ...base, content: "-" } as any)?.rating).toBe(
      "-",
    );
    expect(parseEvaluationEvent({ ...base, content: "+" } as any)?.rating).toBe(
      "+",
    );
    expect(parseEvaluationEvent({ ...base, content: "   " } as any)).toBeNull();
  });

  it("parseEvaluationEvent rejects invalid discussion tag", () => {
    const event = {
      id: "eval-1",
      kind: 7,
      pubkey: "evaluator",
      content: "+",
      created_at: 100,
      tags: [
        ["e", "post-1"],
        ["a", `34550:${discussionPointer.pubkey}:naddr1invalid`],
      ],
      sig: "sig",
    };

    const parsed = parseEvaluationEvent(event as any);

    expect(parsed).toBeNull();
  });
});

describe("validatePostForm content length boundary", () => {
  it("accepts post content at exactly 1000 characters", () => {
    expect(validatePostForm({ content: "a".repeat(1000) })).toEqual([]);
  });

  it("rejects post content over 1000 characters with the 1000-character error", () => {
    expect(validatePostForm({ content: "a".repeat(1001) })).toContain(
      "投稿内容は1000文字以内で入力してください",
    );
  });
});
