import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";

import { LocationAccessSheetExport } from "../LocationAccessSheetExport";
import { track } from "@/lib/analytics/tracking";
import type { LocationAccess } from "@/lib/location/location-access";

jest.mock("@/lib/analytics/tracking", () => ({ track: jest.fn() }));

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

const mockCreateObjectURL = jest.fn(() => "blob:access-sheet");
const mockRevokeObjectURL = jest.fn();
let mockAnchorClick: jest.SpyInstance;

const access: LocationAccess = {
  stop: { id: "STP_000001_001", name: "区役所前", lat: 35.6941, lng: 139.7532 },
  facility: { lat: 35.694, lng: 139.753 },
  walkMeters: 640,
  hasSteps: true,
  hasSteepSlope: false,
  path: [
    [139.7532, 35.6941],
    [139.753, 35.694],
  ],
};

beforeAll(() => {
  Object.defineProperty(window, "URL", {
    value: {
      createObjectURL: mockCreateObjectURL,
      revokeObjectURL: mockRevokeObjectURL,
    },
    writable: true,
  });
});

beforeEach(() => {
  jest.clearAllMocks();
  mockAnchorClick = jest
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => undefined);
});

afterEach(() => {
  mockAnchorClick.mockRestore();
});

function renderExport() {
  return render(
    <LocationAccessSheetExport facilityName="千代田区役所" access={access} />,
  );
}

describe("LocationAccessSheetExport", () => {
  it("印刷するボタンから紙面のAPIへ、欄の値と折れ線を送る", async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      blob: () =>
        Promise.resolve(new Blob(["pdf"], { type: "application/pdf" })),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderExport();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "印刷する" }));
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/pdf/location-access",
        expect.objectContaining({ method: "POST" }),
      );
    });
    const [, init] = fetchMock.mock.calls[0] as [string, { body: string }];
    expect(JSON.parse(init.body)).toEqual({
      facilityName: "千代田区役所",
      stopName: "区役所前",
      walkMeters: 640,
      hasSteps: true,
      hasSteepSlope: false,
      stop: { lat: 35.6941, lon: 139.7532 },
      facility: { lat: 35.694, lng: 139.753 },
      path: access.path,
    });
    expect(mockCreateObjectURL).toHaveBeenCalled();
    expect(mockAnchorClick).toHaveBeenCalled();
    expect(mockRevokeObjectURL).toHaveBeenCalledWith("blob:access-sheet");
  });

  it("紙面の出力を開始したとき、場所の出力として計測する", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      blob: () => Promise.resolve(new Blob(["pdf"])),
    }) as unknown as typeof fetch;

    renderExport();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "印刷する" }));
    });

    expect(track).toHaveBeenCalledWith("result_action", { action: "location" });
  });

  it("生成中はボタンを押せなくし、進行中を支援技術へ伝える", async () => {
    let release: ((response: object) => void) | undefined;
    const pending = new Promise<object>((resolve) => {
      release = resolve;
    });
    global.fetch = jest.fn().mockReturnValue(pending) as unknown as typeof fetch;

    renderExport();
    fireEvent.click(screen.getByRole("button", { name: "印刷する" }));

    await waitFor(() => {
      const button = screen.getByRole("button", { name: "印刷する" });
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute("aria-busy", "true");
    });

    fireEvent.click(screen.getByRole("button", { name: "印刷する" }));
    expect(global.fetch).toHaveBeenCalledTimes(1);

    await act(async () => {
      release?.({
        ok: true,
        blob: () => Promise.resolve(new Blob(["pdf"])),
      });
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "印刷する" })).toBeEnabled();
    });
  });

  it("失敗したときはAPIの文言を欄の中に出す", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      json: () =>
        Promise.resolve({
          success: false,
          error: "地図を描画できなかったため、PDFを生成できませんでした。",
        }),
    }) as unknown as typeof fetch;

    renderExport();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "印刷する" }));
    });

    const alert = await screen.findByRole("alert");
    expect(baseText(alert)).toBe(
      "地図を描画できなかったため、PDFを生成できませんでした。",
    );
    expect(mockAnchorClick).not.toHaveBeenCalled();
  });

  it("通信が失敗したときも日本語の文言を出す", async () => {
    global.fetch = jest
      .fn()
      .mockRejectedValue(new Error("offline")) as unknown as typeof fetch;

    renderExport();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "印刷する" }));
    });

    const alert = await screen.findByRole("alert");
    expect(baseText(alert)).toContain("PDFの生成に失敗しました。");
  });
});
