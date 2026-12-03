import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import RoutePdfExport from "../RoutePdfExport";
import { track } from "@/lib/analytics/tracking";

jest.mock("@/lib/analytics/tracking", () => ({ track: jest.fn() }));

// モックデータ
const mockOriginStop = {
  stopId: "origin123",
  stopName: "出発バス停",
  distance: 0.2,
};

const mockDestinationStop = {
  stopId: "dest456",
  stopName: "到着バス停",
  distance: 0.3,
};

const mockRoutes = [
  {
    routeId: "route1",
    routeName: "ルート1",
    routeShortName: "R1",
    routeLongName: "出発地〜目的地直通ルート",
    routeColor: "FF0000",
    routeTextColor: "FFFFFF",
    departureTime: "9:30",
    arrivalTime: "10:15",
  },
];

// 権限確認APIのモック設定
// サポーター支援者の場合
const mockSupporterResponse = {
  success: true,
  canPrint: true,
  isLoggedIn: true,
  isSupporter: true,
};

// APIのモック化
global.fetch = jest.fn().mockImplementation((url) => {
  if (url === "/api/pdf/check-permission") {
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve(mockSupporterResponse),
    });
  }
  // 他のAPIエンドポイントの場合はデフォルトのレスポンスを返す
  return Promise.resolve({
    ok: true,
    json: () => Promise.resolve({ success: true }),
  });
});

// react-to-printのモック
jest.mock("react-to-print", () => ({
  useReactToPrint: jest.fn().mockImplementation(() => jest.fn()),
}));

// window.URL.createObjectURLのモック
const mockCreateObjectURL = jest.fn();
const mockRevokeObjectURL = jest.fn();
let mockAnchorClick: jest.SpyInstance;

beforeAll(() => {
  // window.URLのモックを設定
  Object.defineProperty(window, "URL", {
    value: {
      createObjectURL: mockCreateObjectURL,
      revokeObjectURL: mockRevokeObjectURL,
    },
    writable: true,
  });
});

beforeEach(() => {
  // 各テストの前にモックをリセット
  mockCreateObjectURL.mockReset();
  mockRevokeObjectURL.mockReset();
  mockCreateObjectURL.mockReturnValue("blob:mock-url");
  mockAnchorClick = jest
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => undefined);
});

afterEach(() => {
  mockAnchorClick.mockRestore();
});

describe("RoutePdfExport", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // デフォルトではサポーター権限があるようにモック設定
    (global.fetch as jest.Mock).mockImplementation((url) => {
      if (url === "/api/pdf/check-permission") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockSupporterResponse),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });
    });
  });

  it("正常にPDF出力ボタンが表示されること", async () => {
    render(
      <RoutePdfExport
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={mockRoutes}
        type="direct"
        transfers={0}
      />
    );

    // ボタンが表示されることを確認
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "印刷する" })).toBeInTheDocument();
    });
  });

  it("PDFボタンをクリックするとPDF出力処理が呼ばれること", async () => {
    // APIレスポンスのモック
    (global.fetch as jest.Mock).mockImplementation((url) => {
      if (url === "/api/pdf/check-permission") {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockSupporterResponse),
        });
      }
      if (url === "/api/pdf/generate") {
        return Promise.resolve({
          ok: true,
          blob: () =>
            Promise.resolve(new Blob(["test"], { type: "application/pdf" })),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });
    });

    render(
      <RoutePdfExport
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={mockRoutes}
        type="direct"
        transfers={0}
      />
    );

    // ボタンが表示されることを確認し、クリック
    await waitFor(() => {
      const button = screen.getByRole("button", { name: "印刷する" });
      expect(button).toBeInTheDocument();
      fireEvent.click(button);
    });

    // PDFダウンロードリンクが作成されることを確認
    await waitFor(() => {
      expect(mockCreateObjectURL).toHaveBeenCalled();
    });
    expect(track).toHaveBeenCalledWith("result_action", { action: "pdf" });
  });

  it("PDF生成中もアイコンのDOMノードを維持し、ビジー状態を通知すること", async () => {
    let resolvePdfResponse: ((response: object) => void) | undefined;
    const pdfResponse = new Promise<object>((resolve) => {
      resolvePdfResponse = resolve;
    });
    (global.fetch as jest.Mock).mockReturnValue(pdfResponse);

    render(
      <RoutePdfExport
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={mockRoutes}
        type="direct"
        transfers={0}
      />
    );

    const button = screen.getByRole("button", { name: "印刷する" });
    const downloadIcon = button.querySelector("svg");
    expect(downloadIcon).not.toBeNull();

    fireEvent.click(button);

    await waitFor(() => {
      const loadingButton = screen.getByRole("button", { name: "印刷する" });
      expect(loadingButton).toBeDisabled();
      expect(loadingButton).toHaveAttribute("aria-busy", "true");
    });
    expect(screen.queryByRole("button", { name: "生成中..." })).not.toBeInTheDocument();
    expect(button.querySelector("svg")).toBe(downloadIcon);

    await act(async () => {
      resolvePdfResponse?.({
        ok: true,
        blob: () =>
          Promise.resolve(new Blob(["test"], { type: "application/pdf" })),
      });
    });
    await waitFor(() => {
      const idleButton = screen.getByRole("button", { name: "印刷する" });
      expect(idleButton).toBeEnabled();
      expect(idleButton).not.toHaveAttribute("aria-busy");
    });
  });

  it("ダウンロードリンクが外部で除去されてもエラー表示に切り替わらないこと", async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      blob: () =>
        Promise.resolve(new Blob(["test"], { type: "application/pdf" })),
    });
    mockAnchorClick.mockImplementation(function removeClickedAnchor(
      this: HTMLAnchorElement
    ) {
      this.remove();
    });

    render(
      <RoutePdfExport
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={mockRoutes}
        type="direct"
        transfers={0}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "印刷する" }));

    await waitFor(() => {
      expect(mockRevokeObjectURL).toHaveBeenCalledWith("blob:mock-url");
      expect(screen.queryByText("PDF生成エラー")).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "印刷する" })
      ).toBeEnabled();
    });
  });

  it("APIエラー時に簡潔で再試行可能なエラーメッセージが表示されること", async () => {
    // エラーレスポンスを返すようにモックを設定
    (global.fetch as jest.Mock).mockImplementation((url) => {
      if (url === "/api/pdf/generate") {
        return Promise.resolve({
          ok: false,
          status: 500,
          json: () =>
            Promise.resolve({
              success: false,
              error: "サーバーエラーが発生しました",
            }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });
    });

    render(
      <RoutePdfExport
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={mockRoutes}
        type="direct"
        transfers={0}
      />
    );

    // ボタンをクリック
    await waitFor(() => {
      const button = screen.getByRole("button", { name: "印刷する" });
      fireEvent.click(button);
    });

    // エラー表示に余分な操作を追加せず、再試行は本来の操作から行える。
    await waitFor(() => {
      const alert = screen.getByRole("alert");
      expect(alert).toHaveTextContent(
        "PDF生成エラー: サーバーエラーが発生しました"
      );
      expect(alert).toHaveClass(
        "alert-error",
        "alert-soft",
        "text-base-content!"
      );
      expect(
        screen.queryByRole("button", { name: "閉じる" })
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "印刷する" })
      ).toBeEnabled();
    });
  });
});

describe("RoutePdfExport の送信本文", () => {
  type SentBody = Record<string, unknown>;

  async function sendPdfBody(props: Record<string, unknown>): Promise<SentBody> {
    const fetchMock = global.fetch as jest.Mock;
    fetchMock.mockClear();
    fetchMock.mockImplementation((url: string) => {
      if (url === "/api/pdf/generate") {
        return Promise.resolve({
          ok: true,
          blob: () =>
            Promise.resolve(new Blob(["test"], { type: "application/pdf" })),
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    });

    render(
      <RoutePdfExport
        originStop={mockOriginStop}
        destinationStop={mockDestinationStop}
        routes={mockRoutes}
        type="direct"
        transfers={0}
        {...props}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "印刷する" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/pdf/generate",
        expect.objectContaining({ method: "POST" })
      );
    });
    const calls = fetchMock.mock.calls.filter(
      ([url]) => url === "/api/pdf/generate"
    );
    return JSON.parse(calls[0][1].body as string) as SentBody;
  }

  it("地点表記と徒歩の注記を送る", async () => {
    const body = await sendPdfBody({
      originPlace: { role: "origin", label: "一番町1-2", address: "千代田区一番町1-2" },
      destinationPlace: { role: "destination", label: "千代田区役所" },
      originWalkMeters: 320,
      destinationWalkMeters: 240,
      originWalkHasSteps: true,
      destinationWalkHasSteps: false,
      originWalkHasSteepSlope: false,
      destinationWalkHasSteepSlope: true,
    });

    expect(body.originPlace).toEqual({
      role: "origin",
      label: "一番町1-2",
      address: "千代田区一番町1-2",
    });
    expect(body.destinationPlace).toEqual({
      role: "destination",
      label: "千代田区役所",
    });
    expect(body.originWalkMeters).toBe(320);
    expect(body.destinationWalkMeters).toBe(240);
    expect(body.originWalkHasSteps).toBe(true);
    expect(body.destinationWalkHasSteps).toBe(false);
    expect(body.originWalkHasSteepSlope).toBe(false);
    expect(body.destinationWalkHasSteepSlope).toBe(true);
  });

  it("遠い徒歩区間でも距離だけを送り、警告の文言は送らない", async () => {
    const body = await sendPdfBody({
      originWalkMeters: 535,
      destinationWalkMeters: 120,
    });

    expect(body.originWalkMeters).toBe(535);
    expect(body.destinationWalkMeters).toBe(120);
    expect(JSON.stringify(body)).not.toContain("バス停から遠い");
    expect(JSON.stringify(body)).not.toContain("階段");
  });

  it("経路本文と同じ項目を渡す", async () => {
    const body = await sendPdfBody({
      selectedDateTime: "2026-12-01T09:07",
      originLat: 35.6901,
      originLng: 139.7499,
      destLat: 35.6999,
      destLng: 139.7601,
      walkPaths: { originToStop: [[139.7499, 35.6901]] },
      memoData: new Map(),
    });

    for (const key of [
      "originStop",
      "destinationStop",
      "routes",
      "selectedDateTime",
      "originLat",
      "originLng",
      "destLat",
      "destLng",
      "walkPaths",
    ]) {
      expect(body).toHaveProperty(key);
    }
  });
});
