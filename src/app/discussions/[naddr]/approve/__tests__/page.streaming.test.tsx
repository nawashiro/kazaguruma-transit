import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import PostApprovalPage from "../page";
import type { DiscussionDetailModel } from "@/components/discussion/DiscussionDetailProvider";
import type {
  Discussion,
  DiscussionPost,
  PostApproval,
} from "@/types/discussion";

const useAuthMock = jest.fn();
const mockUseDiscussionMeta = jest.fn();
const mockUseDiscussionDetail = jest.fn();
let isModeratorResult = false;

jest.mock("next/navigation", () => ({
  useParams: () => ({ naddr: "naddr-test" }),
}));

jest.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => useAuthMock(),
}));

jest.mock("@/components/discussion/DiscussionTabLayout", () => ({
  useDiscussionMeta: () => mockUseDiscussionMeta(),
}));

jest.mock("@/components/discussion/DiscussionDetailProvider", () => ({
  useDiscussionDetail: () => mockUseDiscussionDetail(),
}));

jest.mock("@/lib/config/discussion-config", () => ({
  isDiscussionsEnabled: () => true,
  getNostrServiceConfig: () => ({ relays: [], defaultTimeout: 500 }),
}));

jest.mock("@/lib/nostr/naddr-utils", () => ({
  extractDiscussionFromNaddr: () => ({
    discussionId: "34550:author:tag",
    authorPubkey: "author",
    dTag: "tag",
  }),
}));

jest.mock("@/lib/nostr/nostr-service", () => {
  const serviceMock = {
    streamEventsOnEvent: jest.fn(),
    streamApprovals: jest.fn(),
  };
  return {
    createNostrService: () => serviceMock,
    __mock: serviceMock,
  };
});

const { __mock: serviceMock } = jest.requireMock("@/lib/nostr/nostr-service");

jest.mock("@/lib/nostr/discussion-ndk-gateway", () => ({
  createDiscussionNdkGateway: () => ({ queryWithCompletion: jest.fn() }),
}));

jest.mock("@/lib/nostr/nostr-read-executor", () => {
  const executeNostrRead = jest.fn();
  return { executeNostrRead, __mock: { executeNostrRead } };
});

const { __mock: discussionReadExecutorMock } = jest.requireMock(
  "@/lib/nostr/nostr-read-executor",
);

jest.mock("@/lib/nostr/nostr-utils", () => ({
  parseDiscussionEvent: (event: any) =>
    event.kind === 34550
      ? {
          id: "34550:author:tag",
          title: "Title",
          description: "desc",
          authorPubkey: "author",
          dTag: "tag",
          moderators: [{ pubkey: "moderator-1" }],
          createdAt: 1,
          event,
        }
      : null,
  parsePostEvent: (event: any) =>
    event.kind === 1111
      ? {
          id: event.id,
          content: event.content,
          authorPubkey: "poster",
          discussionId: "34550:author:tag",
          createdAt: event.created_at,
          approved: event.id === "post-approved",
          event,
        }
      : null,
  parseApprovalEvent: () => null,
  formatRelativeTime: () => "now",
  getAdminPubkeyHex: () => "admin",
  isModerator: () => isModeratorResult,
}));

const layoutDiscussion: Discussion = {
  id: "34550:author:tag",
  title: "Title",
  description: "desc",
  authorPubkey: "author",
  dTag: "tag",
  moderators: [{ pubkey: "moderator-1" }],
  createdAt: 1,
  event: {
    id: "discussion-event",
    pubkey: "author",
    kind: 34550,
    created_at: 1,
    tags: [
      ["d", "tag"],
      ["name", "Title"],
    ],
    content: "desc",
    sig: "sig",
  },
};

const pendingPost: DiscussionPost = {
  id: "post-1",
  content: "pending post",
  authorPubkey: "poster",
  discussionId: "34550:author:tag",
  createdAt: 2,
  approved: false,
  approvalState: "unapproved",
  approvedBy: [],
  event: {
    id: "post-1",
    pubkey: "poster",
    kind: 1111,
    created_at: 2,
    tags: [["a", "34550:author:tag"]],
    content: "pending post",
    sig: "sig",
  },
};

const approvedPost: DiscussionPost = {
  id: "post-approved",
  content: "approved post",
  authorPubkey: "poster",
  discussionId: "34550:author:tag",
  createdAt: 3,
  approved: true,
  approvalState: "approved",
  approvedBy: ["moderator-1"],
  approvedAt: 4,
  event: {
    id: "post-approved",
    pubkey: "poster",
    kind: 1111,
    created_at: 3,
    tags: [["a", "34550:author:tag"]],
    content: "approved post",
    sig: "sig",
  },
};

const approvedPostApproval: PostApproval = {
  id: "approval-approved",
  postId: "post-approved",
  postAuthorPubkey: "poster",
  moderatorPubkey: "moderator-1",
  discussionId: "34550:author:tag",
  createdAt: 4,
  event: {
    id: "approval-approved",
    pubkey: "moderator-1",
    kind: 4550,
    created_at: 4,
    tags: [
      ["a", "34550:author:tag"],
      ["e", "post-approved"],
      ["p", "poster"],
    ],
    content: "",
    sig: "sig",
  },
};

const createReadyDetailModel = (
  overrides: Partial<DiscussionDetailModel> = {},
): DiscussionDetailModel => ({
  state: "ready",
  snapshot: {
    discussion: layoutDiscussion,
    posts: [pendingPost, approvedPost],
    approvals: [approvedPostApproval],
    moderatorRequests: [],
    evaluations: [],
    userEvaluationIds: new Set<string>(),
    relayProvenance: { successfulRelayUrlsByPhase: {} },
  },
  error: null,
  completionReason: "eose",
  relayProvenance: { successfulRelayUrlsByPhase: {} },
  isFallback: false,
  reload: jest.fn(async () => undefined),
  addPost: jest.fn(),
  addApproval: jest.fn(),
  removeApproval: jest.fn(),
  ...overrides,
});

describe("PostApprovalPage streaming", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    isModeratorResult = false;
    discussionReadExecutorMock.executeNostrRead.mockResolvedValue({
      events: [],
      completionReason: "eose",
      duplicateCount: 0,
      elapsedMs: 0,
      attemptedRelayUrls: [],
      successfulEventRelayUrls: [],
      sourceRelayUrlsByEventId: {},
      attempts: [],
    });
    // The route fixture is supplied only by the public detail model.
    mockUseDiscussionMeta.mockReturnValue(undefined);
    mockUseDiscussionDetail.mockReturnValue(createReadyDetailModel());
  });

  it("uses the shared detail snapshot without starting an approval-page read", async () => {
    useAuthMock.mockReturnValue({
      user: { pubkey: "author", isLoggedIn: true },
      signEvent: jest.fn(),
    });

    render(<PostApprovalPage />);

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(discussionReadExecutorMock.executeNostrRead).not.toHaveBeenCalled();
    expect(serviceMock.streamEventsOnEvent).not.toHaveBeenCalled();
    expect(serviceMock.streamApprovals).not.toHaveBeenCalled();
  });

  it("shows detail loading before finalizing empty or permission states", () => {
    useAuthMock.mockReturnValue({
      user: { pubkey: "viewer", isLoggedIn: true },
      signEvent: jest.fn(),
    });
    mockUseDiscussionDetail.mockReturnValue(
      createReadyDetailModel({
        state: "loading",
        snapshot: null,
        completionReason: null,
      }),
    );

    render(<PostApprovalPage />);

    expect(screen.getByText("会話情報を読み込み中...")).toBeInTheDocument();
    expect(screen.queryByText("承認待ちの投稿はありません")).not.toBeInTheDocument();
    expect(screen.queryByText("会話が見つかりません。")).not.toBeInTheDocument();
    expect(
      screen.queryByText("投稿を承認するにはモデレーターになる必要があります。"),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "承認" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "承認を撤回" })).not.toBeInTheDocument();
  });

  it("disables approval while a post approval state is unknown", async () => {
    useAuthMock.mockReturnValue({
      user: { pubkey: "author", isLoggedIn: true },
      signEvent: jest.fn(),
    });
    const shared = mockUseDiscussionDetail();
    if (!shared.snapshot) {
      throw new Error("Expected the default detail fixture to be ready");
    }
    mockUseDiscussionDetail.mockReturnValue({
      ...shared,
      snapshot: {
        ...shared.snapshot,
        posts: shared.snapshot.posts.map((post: { id: string }) =>
          post.id === "post-1" ? { ...post, approvalState: "unknown" } : post,
        ),
      },
    });

    render(<PostApprovalPage />);

    const button = await screen.findByRole("button", { name: "承認" });
    expect(button).toBeDisabled();
  });

  it("承認を押すと承認イベントを署名・送信し、スナップショットへ追加する", async () => {
    isModeratorResult = true;
    const signEvent = jest.fn(async (template: Record<string, unknown>) => ({
      ...template,
      id: "signed-approval",
      pubkey: "moderator-1",
      created_at: 10,
      sig: "sig",
    }));
    useAuthMock.mockReturnValue({
      user: { pubkey: "moderator-1", isLoggedIn: true },
      signEvent,
    });
    const model = createReadyDetailModel();
    mockUseDiscussionDetail.mockReturnValue(model);
    serviceMock.createApprovalEvent = jest.fn((post: DiscussionPost, discussionId: string) => ({
      kind: 4550,
      content: "",
      tags: [["a", discussionId], ["e", post.id]],
      created_at: 10,
    }));
    serviceMock.publishSignedEvent = jest.fn(async () => true);

    render(<PostApprovalPage />);
    fireEvent.click(await screen.findByRole("button", { name: "承認" }));

    await waitFor(() =>
      expect(model.addApproval).toHaveBeenCalledWith(
        expect.objectContaining({ id: "signed-approval", postId: "post-1" }),
      ),
    );
    expect(serviceMock.publishSignedEvent).toHaveBeenCalledTimes(1);
  });

  it("承認の送信に失敗したときはスナップショットを変えず、操作を戻す", async () => {
    isModeratorResult = true;
    useAuthMock.mockReturnValue({
      user: { pubkey: "moderator-1", isLoggedIn: true },
      signEvent: jest.fn(async (template: Record<string, unknown>) => ({
        ...template,
        id: "signed-approval",
        pubkey: "moderator-1",
        created_at: 10,
        sig: "sig",
      })),
    });
    const model = createReadyDetailModel();
    mockUseDiscussionDetail.mockReturnValue(model);
    serviceMock.createApprovalEvent = jest.fn(() => ({
      kind: 4550,
      content: "",
      tags: [],
      created_at: 10,
    }));
    serviceMock.publishSignedEvent = jest.fn(async () => false);

    render(<PostApprovalPage />);
    const button = await screen.findByRole("button", { name: "承認" });
    fireEvent.click(button);

    await waitFor(() => expect(serviceMock.publishSignedEvent).toHaveBeenCalledTimes(1));
    expect(model.addApproval).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "承認" })).not.toBeDisabled(),
    );
  });

  it("renders timeout as a polite soft status while keeping approval tabs", async () => {
    useAuthMock.mockReturnValue({
      user: { pubkey: "author", isLoggedIn: true },
      signEvent: jest.fn(),
    });
    const reload = jest.fn(async () => undefined);
    mockUseDiscussionDetail.mockReturnValue(
      createReadyDetailModel({
        state: "partial",
        snapshot: null,
        completionReason: "idle-timeout",
        reload,
      }),
    );

    render(<PostApprovalPage />);

    const warningText = await screen.findByText(/会話データの取得に時間がかかっています/);
    const status = warningText.closest<HTMLElement>('[role="status"]');
    expect(status).not.toBeNull();
    if (!status) {
      throw new Error('Expected the approval timeout to be rendered as a status');
    }
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveClass(
      "alert",
      "alert-warning",
      "alert-soft",
      "text-base-content!",
    );
    expect(status).toHaveTextContent(/会話データの取得に時間がかかっています/);
    expect(screen.getByRole("tablist")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "承認待ちタブを開く" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "再読み込み" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("renders detail errors with the public model and reload action", async () => {
    useAuthMock.mockReturnValue({
      user: { pubkey: "author", isLoggedIn: true },
      signEvent: jest.fn(),
    });
    const reload = jest.fn(async () => undefined);
    mockUseDiscussionDetail.mockReturnValue(
      createReadyDetailModel({
        state: "error",
        snapshot: null,
        error: "詳細データの取得に失敗しました。",
        completionReason: "cancelled",
        reload,
      }),
    );

    render(<PostApprovalPage />);

    expect(await screen.findByText("詳細データの取得に失敗しました。"))
      .toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "再読み込み" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("renders not-found from a completed detail model and uses its reload action", async () => {
    useAuthMock.mockReturnValue({
      user: { pubkey: "author", isLoggedIn: true },
      signEvent: jest.fn(),
    });
    const reload = jest.fn(async () => undefined);
    mockUseDiscussionDetail.mockReturnValue(
      createReadyDetailModel({
        state: "ready",
        snapshot: null,
        error: "会話が見つかりません。",
        completionReason: "eose",
        reload,
      }),
    );

    render(<PostApprovalPage />);

    const notFoundText = await screen.findByText("会話が見つかりません。");
    const status = notFoundText.closest<HTMLElement>('[role="status"]');
    expect(status).not.toBeNull();
    if (!status) {
      throw new Error('Expected the approval not-found state to be rendered as a status');
    }
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveClass(
      "alert",
      "alert-warning",
      "alert-soft",
      "text-base-content!",
    );
    expect(status).toHaveTextContent("会話が見つかりません。");
    expect(screen.getByRole("tablist")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "承認待ちタブを開く" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "再読み込み" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("shows disabled approval action with reason for non-moderator users", async () => {
    useAuthMock.mockReturnValue({
      user: { pubkey: "viewer", isLoggedIn: true },
      signEvent: jest.fn(),
    });

    render(<PostApprovalPage />);

    const button = await screen.findByRole("button", { name: "承認" });
    expect(button).toBeDisabled();
    expect(
      screen.getByText("この会話の作成者またはモデレーターのみ承認操作できます。")
    ).toBeInTheDocument();
  });

  it("shows one moderator guidance message above the tabs for logged-out users", async () => {
    useAuthMock.mockReturnValue({
      user: { pubkey: "", isLoggedIn: false },
      signEvent: jest.fn(),
    });

    render(<PostApprovalPage />);

    await screen.findByRole("button", { name: "承認" });

    expect(
      screen.getByText("投稿を承認するにはモデレーターになる必要があります。")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "モデレーターになる" })
    ).toHaveAttribute("href", "/discussions/naddr-test/moderators#become-moderator");
    expect(
      screen.queryByText("承認操作にはログインが必要です。")
    ).not.toBeInTheDocument();
  });

  it("hides moderator guidance from the discussion creator", async () => {
    useAuthMock.mockReturnValue({
      user: { pubkey: "author", isLoggedIn: true },
      signEvent: jest.fn(),
    });

    render(<PostApprovalPage />);

    await screen.findByRole("button", { name: "承認" });

    expect(
      screen.queryByText("投稿を承認するにはモデレーターになる必要があります。")
    ).not.toBeInTheDocument();
  });

  it("hides moderator guidance from moderators", async () => {
    isModeratorResult = true;
    useAuthMock.mockReturnValue({
      user: { pubkey: "moderator-1", isLoggedIn: true },
      signEvent: jest.fn(),
    });

    render(<PostApprovalPage />);

    await screen.findByRole("button", { name: "承認" });

    expect(
      screen.queryByText("投稿を承認するにはモデレーターになる必要があります。")
    ).not.toBeInTheDocument();
  });

  it("shows disabled revoke action with reason for non-moderator users", async () => {
    useAuthMock.mockReturnValue({
      user: { pubkey: "viewer", isLoggedIn: true },
      signEvent: jest.fn(),
    });

    render(<PostApprovalPage />);

    const approvedTab = await screen.findByRole("tab", { name: "承認済みタブを開く" });
    fireEvent.click(approvedTab);

    const revokeButton = await screen.findByRole("button", { name: "承認を撤回" });
    expect(revokeButton).toBeDisabled();
    expect(
      screen.getByText("この会話の作成者またはモデレーターのみ承認操作できます。")
    ).toBeInTheDocument();
  });

  it("does not duplicate the parent discussion navigation or headings", async () => {
    useAuthMock.mockReturnValue({
      user: { pubkey: "author", isLoggedIn: true },
      signEvent: jest.fn(),
    });

    render(<PostApprovalPage />);

    await screen.findByRole("button", { name: "承認" });

    expect(screen.queryByRole("link", { name: /会話に戻る/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "投稿承認管理" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "承認待ち投稿" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "承認済み投稿" })).not.toBeInTheDocument();
  });

  it("renders approval filters with daisyUI tabs-box classes", async () => {
    useAuthMock.mockReturnValue({
      user: { pubkey: "author", isLoggedIn: true },
      signEvent: jest.fn(),
    });

    render(<PostApprovalPage />);

    const tablist = await screen.findByRole("tablist");
    expect(tablist).toHaveClass("tabs", "tabs-box");
    expect(screen.getByRole("tab", { name: "承認待ちタブを開く" })).toHaveClass(
      "tab",
      "tab-active"
    );
    expect(screen.getByRole("tab", { name: "承認済みタブを開く" })).toHaveClass("tab");
  });

  it("moves and activates approval tabs with horizontal arrow keys", async () => {
    useAuthMock.mockReturnValue({
      user: { pubkey: "author", isLoggedIn: true },
      signEvent: jest.fn(),
    });

    render(<PostApprovalPage />);

    const pendingTab = await screen.findByRole("tab", {
      name: "承認待ちタブを開く",
    });
    const approvedTab = screen.getByRole("tab", {
      name: "承認済みタブを開く",
    });

    expect(pendingTab).toHaveAttribute("tabindex", "0");
    expect(approvedTab).toHaveAttribute("tabindex", "-1");

    pendingTab.focus();
    fireEvent.keyDown(pendingTab, { key: "ArrowRight" });

    expect(approvedTab).toHaveFocus();
    expect(approvedTab).toHaveAttribute("aria-selected", "true");
    expect(approvedTab).toHaveAttribute("tabindex", "0");
    expect(pendingTab).toHaveAttribute("tabindex", "-1");
    expect(approvedTab).toHaveAttribute(
      "aria-controls",
      screen.getByRole("tabpanel").id
    );

    fireEvent.keyDown(approvedTab, { key: "ArrowRight" });

    expect(pendingTab).toHaveFocus();
    expect(pendingTab).toHaveAttribute("aria-selected", "true");
  });
});
