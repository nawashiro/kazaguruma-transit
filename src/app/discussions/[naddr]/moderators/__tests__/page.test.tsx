import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import ModeratorsPage from "../page";
import type { DiscussionDetailModel } from "@/components/discussion/DiscussionDetailProvider";
import type { NostrEventDTO } from "@/lib/nostr/discussion-ndk-gateway";

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

const createDiscussion = () => ({
  id: "34550:creator:topic",
  dTag: "topic",
  title: "テスト会話",
  description: "説明",
  moderators: [{ pubkey: "moderator" }],
  authorPubkey: "creator",
  createdAt: 10,
  event: {
    id: "discussion-1",
    kind: 34550,
    pubkey: "creator",
    created_at: 10,
    content: "",
    tags: [],
    sig: "signature",
  },
});
const mockReload = jest.fn();
const mockUseDiscussionMeta = jest.fn();
const mockUseDiscussionDetail = jest.fn();
const mockModeratorManagementSection = jest.fn();
const mockModeratorAuthUser = { pubkey: "creator", isLoggedIn: true };
const mockSignEvent = jest.fn();
const mockRouterPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockRouterPush }),
  useParams: () => ({ naddr: "naddr-real-route" }),
}));

jest.mock(
  "../../../../../components/discussion/DiscussionDetailProvider",
  () => ({ useDiscussionDetail: () => mockUseDiscussionDetail() }),
  { virtual: true },
);

jest.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({
    user: mockModeratorAuthUser,
    signEvent: (...args: unknown[]) => mockSignEvent(...args),
  }),
}));
jest.mock("@/components/discussion/DiscussionTabLayout", () => ({
  useDiscussionMeta: () => mockUseDiscussionMeta(),
}));
jest.mock("@/components/discussion/ModeratorManagementSection", () => ({
  ModeratorManagementSection: (props: {
    applications: Array<{
      id: string;
      applicantPubkey: string;
      reason?: string;
    }>;
    moderators: Array<{ pubkey: string }>;
    onToggleApproval: (pubkey: string) => void;
    onToggleRemoval: (pubkey: string) => void;
  }) => {
    mockModeratorManagementSection(props);
    return (
      <section data-testid="moderator-management-section">
        {props.applications.map((application) => (
          <div
            key={application.id}
            data-testid={`moderator-application-${application.id}`}
          >
            <span>{application.reason ?? application.id}</span>
            <button onClick={() => props.onToggleApproval(application.applicantPubkey)}>
              許可を選択
            </button>
          </div>
        ))}
        {props.moderators.map((moderator) => (
          <button
            key={moderator.pubkey}
            onClick={() => props.onToggleRemoval(moderator.pubkey)}
          >
            削除を選択
          </button>
        ))}
      </section>
    );
  },
}));
jest.mock("@/lib/config/discussion-config", () => ({
  getNostrServiceConfig: () => ({ relays: [], defaultTimeout: 1000 }),
}));
jest.mock("@/lib/nostr/nostr-service", () => {
  const serviceMock = {
    publishSignedEvent: jest.fn(),
  };
  return { createNostrService: () => serviceMock, __mock: serviceMock };
});
const { __mock: serviceMock } = jest.requireMock("@/lib/nostr/nostr-service");
jest.mock("@/lib/nostr/discussion-ndk-gateway", () => {
  const gatewayMock = {
    queryWithCompletion: jest.fn(),
    createModeratorUpdateDraft: jest.fn(),
  };
  return { createDiscussionNdkGateway: () => gatewayMock, __mock: gatewayMock };
});
const { __mock: gatewayMock } = jest.requireMock("@/lib/nostr/discussion-ndk-gateway");
jest.mock("@/lib/nostr/nostr-read-executor", () => {
  const executeNostrRead = jest.fn();
  return { executeNostrRead, __mock: { executeNostrRead } };
});
const { __mock: discussionReadExecutorMock } = jest.requireMock(
  "@/lib/nostr/nostr-read-executor",
);
jest.mock("@/lib/nostr/nostr-utils", () => ({
  hexToNpub: (pubkey: string) => `npub-${pubkey}`,
  isValidNpub: () => true,
  npubToHex: (npub: string) => npub,
}));
jest.mock("@/lib/nostr/mnemonic-utils", () => ({
  formatBip39JapaneseMnemonicPreviewFromPubkey: () =>
    "とんかつ やたい うごかす",
}));

const moderatorRequestEvent: NostrEventDTO = {
  id: "moderator-request-1",
  kind: 1111,
  pubkey: "applicant",
  created_at: 20,
  content: "モデレーターになりたいです",
  tags: [
    ["a", "34550:creator:topic"],
    ["t", "moderator-request"],
  ],
  sig: "request-signature",
};
const detailSnapshotFixture: NonNullable<DiscussionDetailModel["snapshot"]> = {
  discussion: createDiscussion(),
  posts: [],
  approvals: [],
  moderatorRequests: [
    {
      id: moderatorRequestEvent.id,
      applicantPubkey: moderatorRequestEvent.pubkey,
      createdAt: moderatorRequestEvent.created_at,
      reason: moderatorRequestEvent.content,
      event: moderatorRequestEvent,
    },
  ],
  evaluations: [],
  userEvaluationIds: new Set<string>(),
  relayProvenance: { successfulRelayUrlsByPhase: {} },
};
const createDetailModel = (
  overrides: Partial<DiscussionDetailModel> = {},
): DiscussionDetailModel => ({
  state: "ready",
  snapshot: detailSnapshotFixture,
  error: null,
  completionReason: "eose",
  relayProvenance: detailSnapshotFixture.relayProvenance,
  isFallback: false,
  reload: mockReload,
  addPost: jest.fn(),
  addApproval: jest.fn(),
  removeApproval: jest.fn(),
  ...overrides,
});

describe("ModeratorsPage direct moderator management", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseDiscussionDetail.mockReturnValue(createDetailModel());
    mockModeratorAuthUser.pubkey = "creator";
    mockModeratorAuthUser.isLoggedIn = true;
    mockReload.mockReset();
    mockSignEvent.mockReset();
    mockSignEvent.mockResolvedValue({
      id: "signed-event",
      kind: 34550,
      pubkey: "creator",
      created_at: 30,
      tags: [],
      content: "",
      sig: "signature",
    });
    gatewayMock.createModeratorUpdateDraft.mockReturnValue({
      kind: 34550,
      content: "",
      tags: [],
      created_at: 30,
    });
    discussionReadExecutorMock.executeNostrRead.mockResolvedValue({
      events: [moderatorRequestEvent],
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
  });

  it("reads moderator applications from the detail snapshot without a page-owned read", async () => {
    render(<ModeratorsPage />);

    expect(discussionReadExecutorMock.executeNostrRead).not.toHaveBeenCalled();
    expect(
      screen.getByTestId("moderator-application-moderator-request-1"),
    ).toHaveTextContent("モデレーターになりたいです");
    expect(mockModeratorManagementSection).toHaveBeenCalledWith(
      expect.objectContaining({
        applications: [
          expect.objectContaining({
            id: "moderator-request-1",
            applicantPubkey: "applicant",
          }),
        ],
      }),
    );
    expect(await screen.findByRole("button", { name: "許可を選択" })).toBeInTheDocument();
  });

  it("shows the detail loading boundary before any moderator state is finalized", () => {
    mockUseDiscussionDetail.mockReturnValue(
      createDetailModel({
        state: "loading",
        snapshot: null,
        completionReason: null,
      }),
    );

    render(<ModeratorsPage />);

    const statuses = screen.getAllByRole("status");
    expect(statuses).toHaveLength(1);
    expect(baseText(statuses[0])).toBe("会話情報を読み込み中...");
    expect(
      baseText(document.body),
    ).not.toContain("会話データの取得に時間がかかっています");
    expect(screen.queryByText("会話情報が見つかりませんでした。")).not.toBeInTheDocument();
    expect(screen.queryByText("申請中のユーザーはいません。")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "モデレーターになる" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "申請する" })).not.toBeInTheDocument();
  });

  it("keeps a partial detail snapshot provisional without a local moderator-request retry", async () => {
    mockUseDiscussionDetail.mockReturnValue(
      createDetailModel({ state: "partial" }),
    );
    discussionReadExecutorMock.executeNostrRead.mockReset();

    render(<ModeratorsPage />);

    expect(discussionReadExecutorMock.executeNostrRead).not.toHaveBeenCalled();
    const applicationStatus = await screen.findByRole("status", {
      name: "モデレーター申請の取得は完了していません",
    });
    expect(applicationStatus).toBeInTheDocument();
    expect(applicationStatus).toHaveClass(
      "alert",
      "alert-warning",
      "alert-soft",
      "text-base-content!",
    );
    expect(applicationStatus).toHaveAttribute("aria-live", "polite");
    expect(screen.queryByText("申請中のユーザーはいません。")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "モデレーター申請を再取得" })).not.toBeInTheDocument();
    expect(discussionReadExecutorMock.executeNostrRead).not.toHaveBeenCalled();
  });

  it("keeps the loading text ruby inside the removable status text", () => {
    mockUseDiscussionDetail.mockReturnValue(
      createDetailModel({
        state: "loading",
        snapshot: null,
        completionReason: null,
      }),
    );

    render(<ModeratorsPage />);

    const loadingStatus = screen.getByRole("status");
    const loadingText = loadingStatus.querySelector("p");
    expect(baseText(loadingText)).toBe("会話情報を読み込み中...");
    expect(loadingText?.querySelector("ruby")).not.toBeNull();
    expect(loadingStatus.querySelector(":scope > ruby")).toBeNull();
  });

  it("shows incomplete discussion retrieval as partial instead of not found", () => {
    mockUseDiscussionDetail.mockReturnValue(
      createDetailModel({
        state: "partial",
        snapshot: null,
        completionReason: "hard-timeout",
        reload: mockReload,
      }),
    );

    render(<ModeratorsPage />);

    const partialStatus = screen.getByRole("status");
    expect(partialStatus).toHaveClass(
      "alert",
      "alert-warning",
      "alert-soft",
      "text-base-content!",
    );
    expect(partialStatus).toHaveAttribute("aria-live", "polite");
    expect(baseText(partialStatus)).toContain(
      "会話データの取得に時間がかかっています",
    );
    expect(screen.getByRole("button", { name: "再読み込み" })).toBeInTheDocument();
    expect(screen.queryByText("会話情報が見つかりませんでした。")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "再読み込み" }));
    expect(mockReload).toHaveBeenCalledTimes(1);
  });

  it("renders detail errors with the public model and reload action", () => {
    mockUseDiscussionDetail.mockReturnValue(
      createDetailModel({
        state: "error",
        snapshot: null,
        error: "詳細データの取得に失敗しました。",
        completionReason: "cancelled",
        reload: mockReload,
      }),
    );

    render(<ModeratorsPage />);

    const errorStatus = screen.getByRole("status");
    expect(baseText(errorStatus)).toContain("詳細データの取得に失敗しました。");
    expect(errorStatus).toHaveAttribute("aria-live", "polite");
    fireEvent.click(screen.getByRole("button", { name: "再読み込み" }));
    expect(mockReload).toHaveBeenCalledTimes(1);
  });
  it("取得完了後に会話がなければ読み込み表示を続けない", () => {
    mockUseDiscussionDetail.mockReturnValue(
      createDetailModel({
        state: "ready",
        snapshot: null,
        error: "会話情報が見つかりませんでした。",
        completionReason: "eose",
        reload: mockReload,
      }),
    );

    render(<ModeratorsPage />);

    expect(baseText(document.body)).not.toContain("会話情報を読み込み中...");
    const notFoundStatus = screen.getByRole("status");
    expect(notFoundStatus).toHaveAttribute("aria-live", "polite");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(notFoundStatus).toHaveClass(
      "alert",
      "alert-error",
      "alert-soft",
      "text-base-content!",
    );
    expect(baseText(notFoundStatus)).toContain(
      "会話情報が見つかりませんでした。",
    );
    fireEvent.click(screen.getByRole("button", { name: "再読み込み" }));
    expect(mockReload).toHaveBeenCalledTimes(1);
  });

  it("enables confirmation when approval and removal selections change", async () => {
    render(<ModeratorsPage />);

    fireEvent.click(await screen.findByRole("button", { name: "許可を選択" }));
    fireEvent.click(screen.getByRole("button", { name: "削除を選択" }));

    expect(screen.getByRole("button", { name: "変更を確定" })).not.toBeDisabled();
    expect(screen.queryByText(/許可予定|削除予定/)).not.toBeInTheDocument();
  });

  it("adds multiple direct moderators and allows each one to be cancelled", async () => {
    render(<ModeratorsPage />);

    await screen.findByRole("button", { name: "許可を選択" });
    const input = screen.getByLabelText("ユーザーID");
    const addButton = screen.getByRole("button", { name: "追加" });

    fireEvent.change(input, { target: { value: "npub1first" } });
    fireEvent.click(addButton);
    fireEvent.change(input, { target: { value: "npub1second" } });
    fireEvent.click(addButton);

    expect(
      screen.getByRole("heading", { level: 3, name: "追加予定のユーザー" }),
    ).toBeVisible();
    expect(screen.getByText("npub1firs…")).toBeVisible();
    expect(screen.getByText("npub1seco…")).toBeVisible();
    expect(screen.getAllByRole("button", { name: "取り消す" })).toHaveLength(2);
    expect(
      screen.getByRole("button", { name: "変更を確定" }),
    ).not.toBeDisabled();

    fireEvent.click(screen.getAllByRole("button", { name: "取り消す" })[0]);

    expect(screen.queryByText("npub1firs…")).not.toBeInTheDocument();
    expect(screen.getByText("npub1seco…")).toBeVisible();
    expect(screen.getByRole("button", { name: "変更を確定" })).not.toBeDisabled();
  });

  it("keeps the direct moderator button joined to the input", async () => {
    render(<ModeratorsPage />);

    await screen.findByRole("button", { name: "許可を選択" });
    const input = screen.getByLabelText("ユーザーID");
    const addButton = screen.getByRole("button", { name: "追加" });

    expect(addButton).toHaveClass("join-item");
    expect(addButton).not.toHaveClass("rounded-full");
    expect(input.closest(".join")).toContainElement(addButton);
  });

  it("associates duplicate-user errors with the direct moderator input", async () => {
    render(<ModeratorsPage />);

    await screen.findByRole("button", { name: "許可を選択" });
    const input = screen.getByLabelText("ユーザーID");
    const addButton = screen.getByRole("button", { name: "追加" });
    fireEvent.change(input, { target: { value: "npub1duplicate" } });
    fireEvent.click(addButton);
    fireEvent.change(input, { target: { value: "npub1duplicate" } });
    fireEvent.click(addButton);

    const error = screen.getByRole("alert");
    expect(error).toBeVisible();
    expect(baseText(error)).toContain("そのユーザーはすでに追加予定です。");
    expect(error).toHaveClass("text-base-content");
    expect(input).toHaveAttribute("aria-describedby", "direct-moderator-error");
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("navigates an unauthenticated moderator request to login without opening LoginModal or auto-publishing", async () => {
    mockModeratorAuthUser.pubkey = "";
    mockModeratorAuthUser.isLoggedIn = false;
    const view = render(<ModeratorsPage />);

    fireEvent.click(await screen.findByRole("button", { name: "ログイン" }));

    expect(mockRouterPush).toHaveBeenCalledTimes(1);
    const target = mockRouterPush.mock.calls[0][0] as string;
    const targetUrl = new URL(target, "https://kazaguruma.invalid");
    expect(targetUrl.pathname).toBe("/login");
    expect(targetUrl.searchParams.get("returnTo")).toBe(
      "/discussions/naddr-real-route/moderators",
    );
    expect(targetUrl.searchParams.has("action")).toBe(false);
    expect(targetUrl.searchParams.has("payload")).toBe(false);
    expect(targetUrl.searchParams.has("draft")).toBe(false);
    expect(screen.queryByTestId("login-modal")).not.toBeInTheDocument();
    expect(serviceMock.publishSignedEvent).not.toHaveBeenCalled();

    mockModeratorAuthUser.pubkey = "creator";
    mockModeratorAuthUser.isLoggedIn = true;
    view.rerender(<ModeratorsPage />);
    await screen.findByRole("button", { name: "許可を選択" });
    expect(serviceMock.publishSignedEvent).not.toHaveBeenCalled();
  });

  it("変更を確定すると公開し、再読み込みする", async () => {
    serviceMock.publishSignedEvent.mockResolvedValue(true);

    render(<ModeratorsPage />);
    fireEvent.click(await screen.findByRole("button", { name: "許可を選択" }));
    fireEvent.click(screen.getByRole("button", { name: "変更を確定" }));

    await waitFor(() =>
      expect(serviceMock.publishSignedEvent).toHaveBeenCalledTimes(1),
    );
    await waitFor(() => expect(mockReload).toHaveBeenCalled());
  });

  it("確定の公開に失敗したときはエラーを示し、再読み込みしない", async () => {
    serviceMock.publishSignedEvent.mockResolvedValue(false);

    render(<ModeratorsPage />);
    fireEvent.click(await screen.findByRole("button", { name: "許可を選択" }));
    fireEvent.click(screen.getByRole("button", { name: "変更を確定" }));

    expect(baseText(await screen.findByRole("alert"))).toContain(
      "モデレーター変更の確定に失敗しました。",
    );
    expect(mockReload).not.toHaveBeenCalled();
  });

  it("申請を送信すると公開し、理由欄を空にする", async () => {
    mockModeratorAuthUser.pubkey = "new-applicant";
    serviceMock.publishSignedEvent.mockResolvedValue(true);

    render(<ModeratorsPage />);
    const reason = await screen.findByPlaceholderText("申請理由（任意）");
    fireEvent.change(reason, { target: { value: "お願いします" } });
    fireEvent.click(screen.getByRole("button", { name: "申請する" }));

    await waitFor(() =>
      expect(serviceMock.publishSignedEvent).toHaveBeenCalledTimes(1),
    );
    await waitFor(() =>
      expect(screen.getByPlaceholderText("申請理由（任意）")).toHaveValue(""),
    );
  });

  it("申請の送信に失敗したときはエラーを示す", async () => {
    mockModeratorAuthUser.pubkey = "new-applicant";
    serviceMock.publishSignedEvent.mockResolvedValue(false);

    render(<ModeratorsPage />);
    fireEvent.change(await screen.findByPlaceholderText("申請理由（任意）"), {
      target: { value: "お願いします" },
    });
    fireEvent.click(screen.getByRole("button", { name: "申請する" }));

    expect(baseText(await screen.findByRole("alert"))).toContain(
      "モデレーター申請の送信に失敗しました。",
    );
  });
});
