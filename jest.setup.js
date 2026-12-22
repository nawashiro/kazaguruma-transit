// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import "@testing-library/jest-dom";

// jsdomは`display: ruby`を持たない。アクセシブル名の計算は、インライン以外の
// 子要素の前後に空白を入れるため、ブラウザと同じくルビをインラインとして扱わせる。
if (typeof document !== "undefined") {
  document.head.appendChild(
    Object.assign(document.createElement("style"), {
      textContent: "ruby, span { display: inline; }",
    }),
  );
}

// Keep NDK's protocol codecs real while isolating transport and signing in tests.
jest.mock("@nostr-dev-kit/ndk", () => {
  const actual = jest.requireActual("@nostr-dev-kit/ndk");
  const transportMock = jest.requireActual("./src/__mocks__/ndk");

  return {
    __esModule: true,
    ...actual,
    default: transportMock.default,
    NDKEvent: transportMock.NDKEvent,
    NDKPrivateKeySigner: transportMock.NDKPrivateKeySigner,
    NDKRelaySet: transportMock.NDKRelaySet,
  };
});

if (typeof window !== "undefined") {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: jest.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      addListener: jest.fn(),
      removeListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });
}

// localStorage mock for testing browser storage
const store = {};
Object.defineProperty(global, "localStorage", {
  configurable: true,
  value: {
    getItem: (key) => (key in store ? store[key] : null),
    setItem: (key, value) => {
      store[key] = String(value);
    },
    removeItem: (key) => {
      delete store[key];
    },
    clear: () => {
      Object.keys(store).forEach((key) => delete store[key]);
    },
  },
});

// TextEncoder/TextDecoder polyfill for crypto libraries
import { TextEncoder, TextDecoder } from 'util';
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

// Fetch APIのモック設定
import { enableMocks } from "jest-fetch-mock";
enableMocks();

// コンポーネントテスト用のモック設定
// NextResponseのモックは削除 - コンポーネントテストでは不要

// モックを設定
jest.mock(
  "gtfs",
  () => ({
    importGtfs: jest.fn(),
    getStops: jest.fn().mockResolvedValue([]),
    getRoutes: jest.fn().mockResolvedValue([]),
    getTrips: jest.fn().mockResolvedValue([]),
    getStoptimes: jest.fn().mockResolvedValue([]),
    openDb: jest.fn(),
    closeDb: jest.fn(),
  }),
  { virtual: true }
);

// NextResponseのモックを作成
jest.mock("next/server", () => {
  return {
    NextRequest: class MockNextRequest {
      constructor(url, init = {}) {
        this.url = url;
        this.method = init.method || "GET";
        this.headers = new Map();
        this.body = init.body || null;
        this.nextUrl = new URL(url, "http://localhost");
        this.searchParams = this.nextUrl.searchParams;
      }
    },
    NextResponse: {
      json: (body, init) => {
        return {
          status: init?.status || 200,
          json: () => Promise.resolve(body),
        };
      },
    },
  };
});

// loggerの共通モック設定
jest.mock("@/utils/logger", () => ({
  logger: {
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
  },
}));

