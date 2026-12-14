import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { BusStopMemo } from "../BusStopMemo";
import type { PostWithStats } from "@/types/discussion";
import type { DiscussionModerationSnapshot } from "@/lib/discussion/discussion-moderation-snapshot";

const projectBusStopSnapshot = jest.fn();

jest.mock("@/lib/discussion/bus-stop-projection", () => ({
  projectBusStopSnapshot: (...args: unknown[]) => projectBusStopSnapshot(...args),
}));

jest.mock("../useBusStopModeration", () => ({
  useBusStopModeration: jest.fn(),
  readBusStopModerationSnapshot: jest.fn(),
}));

jest.mock("@/lib/config/discussion-config", () => ({
  getDiscussionConfig: () => ({
    busStopDiscussionId: "discussion-1",
    relays: [],
  }),
  isDiscussionsEnabled: () => true,
}));

jest.mock("@/lib/nostr/nostr-service", () => ({
  createNostrService: () => ({
    getEvaluationsForPosts: jest.fn().mockResolvedValue([]),
  }),
}));

const { useBusStopModeration } = jest.requireMock(
  "../useBusStopModeration",
) as {
  useBusStopModeration: jest.Mock;
};

const snapshotWithPost = {
  primaryEvents: [{ id: "post-1" }],
  moderatorRequestEvents: [],
  approvalEvents: [{ id: "approval-1" }],
  relayUrls: [],
  initialRelayUrls: [],
  attemptedRelayUrls: [],
  nextRelayUrls: [],
  successfulRelayUrls: [],
  completionReason: "eose",
  approvalState: "approved",
} as unknown as DiscussionModerationSnapshot;

function memoFor(busStopName: string, content: string): PostWithStats {
  return { id: `memo-${busStopName}`, content, busStopTag: busStopName } as PostWithStats;
}

function showMemoFor(memos: Map<string, PostWithStats>) {
  projectBusStopSnapshot.mockReturnValue({
    posts: Array.from(memos.values()),
    topPostsByStop: memos,
    evaluations: [],
  });
  useBusStopModeration.mockReturnValue({
    snapshot: snapshotWithPost,
    isLoading: false,
    error: null,
    reload: jest.fn(),
  });
}

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

describe("BusStopMemo の見出し構造", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("「コミュニティによるアドバイス」の見出しを1つだけ出す", async () => {
    showMemoFor(
      new Map([
        ["乗車停留所", memoFor("乗車停留所", "乗車停留所のメモ")],
        ["降車停留所", memoFor("降車停留所", "降車停留所のメモ")],
      ]),
    );

    render(<BusStopMemo busStops={["乗車停留所", "降車停留所"]} />);

    const heading = await screen.findByRole("heading", {
      level: 2,
      name: "コミュニティによるアドバイス",
    });
    expect(heading).toBeInTheDocument();
    expect(
      screen.getAllByRole("heading", { level: 2, name: "コミュニティによるアドバイス" }),
    ).toHaveLength(1);
  });

  it("停留所名をh3にし、本文をその下に続ける", async () => {
    showMemoFor(
      new Map([
        ["乗車停留所", memoFor("乗車停留所", "乗車停留所のメモ")],
        ["降車停留所", memoFor("降車停留所", "降車停留所のメモ")],
      ]),
    );

    render(<BusStopMemo busStops={["乗車停留所", "降車停留所"]} />);

    const originHeading = await screen.findByRole("heading", {
      level: 3,
      name: "乗車停留所",
    });
    const destinationHeading = screen.getByRole("heading", {
      level: 3,
      name: "降車停留所",
    });
    const originBody = originHeading.parentElement?.querySelector("p") ?? null;
    const destinationBody =
      destinationHeading.parentElement?.querySelector("p") ?? null;
    expect(baseText(originBody)).toBe("乗車停留所のメモ");
    expect(baseText(destinationBody)).toBe("降車停留所のメモ");
    if (originBody === null) {
      throw new Error("origin memo body was not rendered");
    }
    if (destinationBody === null) {
      throw new Error("destination memo body was not rendered");
    }

    expect(
      originHeading.compareDocumentPosition(originBody) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      originHeading.compareDocumentPosition(destinationHeading) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      destinationHeading.compareDocumentPosition(destinationBody) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("アドバイスが0件のときは見出しを出さない", () => {
    showMemoFor(new Map());

    render(<BusStopMemo busStops={["乗車停留所"]} />);

    expect(
      screen.queryByRole("heading", { name: "コミュニティによるアドバイス" }),
    ).not.toBeInTheDocument();
    expect(screen.queryAllByRole("heading", { level: 3 })).toHaveLength(0);
  });

  it("見出しを本文より大きい20pxと18pxで表示する", async () => {
    showMemoFor(new Map([["乗車停留所", memoFor("乗車停留所", "メモ")]]));

    render(<BusStopMemo busStops={["乗車停留所"]} />);

    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "コミュニティによるアドバイス",
      }),
    ).toHaveClass("text-xl", "font-bold");
    expect(
      screen.getByRole("heading", { level: 3, name: "乗車停留所" }),
    ).toHaveClass("text-lg");
    expect(screen.getByText("メモ")).toHaveClass("text-base");
  });

  it("停留所名の見出しにルビを付け、投稿の本文には付けない", async () => {
    showMemoFor(
      new Map([["乗車停留所", memoFor("乗車停留所", "乗車停留所のメモ")]]),
    );

    render(<BusStopMemo busStops={["乗車停留所"]} />);

    const sectionHeading = await screen.findByRole("heading", {
      level: 2,
      name: "コミュニティによるアドバイス",
    });
    expect(sectionHeading.querySelector("ruby")).toBeNull();
    expect(baseText(sectionHeading)).toBe("コミュニティによるアドバイス");

    const stopHeading = screen.getByRole("heading", {
      level: 3,
      name: "乗車停留所",
    });
    expect(stopHeading.querySelectorAll("ruby")).toHaveLength(2);

    const body = stopHeading.parentElement?.querySelector("p") ?? null;
    expect(body).not.toBeNull();
    expect(baseText(body)).toBe("乗車停留所のメモ");
    expect(body?.querySelectorAll("ruby")).toHaveLength(0);
  });

  it("停留所名の見出しを太字にしない", async () => {
    showMemoFor(new Map([["乗車停留所", memoFor("乗車停留所", "メモ")]]));

    render(<BusStopMemo busStops={["乗車停留所"]} />);

    const heading = await screen.findByRole("heading", {
      level: 3,
      name: "乗車停留所",
    });
    for (const weight of ["font-bold", "font-semibold"]) {
      expect(heading).not.toHaveClass(weight);
    }
  });
});
