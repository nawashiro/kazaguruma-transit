import { EvaluationService } from "../evaluation-service";
import type { DiscussionPost, PostEvaluation } from "@/types/discussion";

jest.mock("@/utils/logger", () => ({
  logger: { log: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const mockRunAnalysis = jest.fn();
const mockPolisConstructor = jest.fn();

jest.mock("../polis-consensus", () => ({
  PolisConsensus: function PolisConsensusMock(this: unknown, votes: unknown) {
    mockPolisConstructor(votes);
    return { runAnalysis: () => mockRunAnalysis() };
  },
}));

function post(id: string, approved: boolean): DiscussionPost {
  return {
    id,
    content: id,
    authorPubkey: "author",
    discussionId: "34550:author:topic",
    createdAt: 1,
    approved,
    event: {
      id,
      kind: 1111,
      pubkey: "author",
      created_at: 1,
      tags: [["a", "34550:author:topic"]],
      content: id,
      sig: "sig",
    },
  };
}

function evaluation(
  evaluatorPubkey: string,
  postId: string,
  rating: "+" | "-",
): PostEvaluation {
  return {
    id: `${evaluatorPubkey}-${postId}`,
    postId,
    evaluatorPubkey,
    rating,
    createdAt: 2,
    event: {
      id: `${evaluatorPubkey}-${postId}`,
      kind: 7,
      pubkey: evaluatorPubkey,
      created_at: 2,
      tags: [],
      content: rating,
      sig: "sig",
    },
  };
}

describe("EvaluationService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("評価を投票へ変換し、未承認の投稿を除外する", async () => {
    mockRunAnalysis.mockReturnValue({
      groupAwareConsensus: { p1: 0.8 },
      groupRepresentativeComments: {
        0: [
          {
            tid: "p1",
            reppnessScore: 0.9,
            zScore: 1.2,
            pValue: 0.03,
            adjustedPValue: 0.06,
            voteType: "agree",
            agreeRatio: 0.8,
            disagreeRatio: 0.2,
          },
        ],
      },
    });

    const posts = [post("p1", true), post("p2", true), post("p3", false)];
    const evaluations = [
      evaluation("u1", "p1", "+"),
      evaluation("u2", "p1", "-"),
      evaluation("u3", "p1", "+"),
      evaluation("u1", "p2", "-"),
      evaluation("u2", "p2", "+"),
      evaluation("u3", "p2", "+"),
      evaluation("u4", "p3", "+"),
      evaluation("u5", "p3", "-"),
    ];

    const result = await new EvaluationService().analyzeConsensus(
      evaluations,
      posts,
    );

    const votes = mockPolisConstructor.mock.calls[0][0] as Array<{
      pid: string;
      tid: string;
      vote: number;
    }>;
    expect(votes).toHaveLength(6);
    expect(votes.filter((vote) => vote.tid === "p3")).toEqual([]);
    expect(votes).toEqual(
      expect.arrayContaining([{ pid: "u1", tid: "p1", vote: 1 }]),
    );
    expect(votes).toEqual(
      expect.arrayContaining([{ pid: "u2", tid: "p1", vote: -1 }]),
    );

    expect(result.groupAwareConsensus).toEqual([
      expect.objectContaining({ postId: "p1", consensusScore: 0.8 }),
    ]);
    expect(result.groupAwareConsensus[0].post).toEqual(
      expect.objectContaining({ id: "p1" }),
    );
    expect(result.groupRepresentativeComments).toEqual([
      expect.objectContaining({
        groupId: 0,
        comments: [
          expect.objectContaining({
            postId: "p1",
            representativenessScore: 0.9,
            pValue: 0.03,
            voteType: "agree",
          }),
        ],
      }),
    ]);
  });

  it("評価が5件未満なら分析せずに空の結果を返す", async () => {
    const posts = [post("p1", true), post("p2", true)];
    const evaluations = [
      evaluation("u1", "p1", "+"),
      evaluation("u2", "p1", "+"),
      evaluation("u3", "p1", "+"),
      evaluation("u4", "p1", "+"),
    ];

    const result = await new EvaluationService().analyzeConsensus(
      evaluations,
      posts,
    );

    expect(result).toEqual({
      groupAwareConsensus: [],
      groupRepresentativeComments: [],
    });
    expect(mockPolisConstructor).not.toHaveBeenCalled();
  });

  it("承認済みの投稿が2件未満なら分析せずに空の結果を返す", async () => {
    const posts = [post("p1", true), post("p2", false), post("p3", false)];
    const evaluations = Array.from({ length: 6 }, (_, index) =>
      evaluation(`u${index}`, "p1", "+"),
    );

    const result = await new EvaluationService().analyzeConsensus(
      evaluations,
      posts,
    );

    expect(result.groupAwareConsensus).toEqual([]);
    expect(mockPolisConstructor).not.toHaveBeenCalled();
  });
});
