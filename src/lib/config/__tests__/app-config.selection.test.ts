/** @jest-environment node */

const mockProductionConfig = {
  appUrl: "http://production.example",
  gaMeasurementId: "",
  discussion: {
    enabled: false,
    adminPubkey: "",
    busStopDiscussionId: "",
    discussionListNaddr: "",
    nostrRelays: ["wss://relay.example"],
    nostrTimeoutMs: 5000,
    readStrategy: {
      idleTimeoutMs: 5000,
      hardTimeoutMs: 15000,
      dedupWindowMs: 250,
    },
  },
  support: {
    enabled: true,
    koFiUsername: "nawashiro",
    heading: "開発者を支援する",
    message: "支援メッセージ",
  },
  announcement: {
    information: "お知らせ本文",
    url: "/announcement",
  },
};

const mockLocalConfig = { ...mockProductionConfig, appUrl: "http://local.example" };

jest.mock("../../../../app-config.json", () => mockProductionConfig);
jest.mock("../../../../app-config.local.json", () => mockLocalConfig);

type AppConfigModule = { appConfig: { appUrl: string } };

function loadWithEnvironment(value: string | undefined): string {
  if (value === undefined) {
    delete process.env.APP_CONFIG_ENV;
  } else {
    process.env.APP_CONFIG_ENV = value;
  }
  let selected = "";
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- 環境ごとにモジュールを読み直す
    const loaded = require("../app-config") as AppConfigModule;
    selected = loaded.appConfig.appUrl;
  });
  return selected;
}

describe("app-config の環境選択", () => {
  const original = process.env.APP_CONFIG_ENV;

  afterEach(() => {
    if (original === undefined) {
      delete process.env.APP_CONFIG_ENV;
    } else {
      process.env.APP_CONFIG_ENV = original;
    }
  });

  it("APP_CONFIG_ENV=production のときは app-config.json を選ぶ", () => {
    expect(loadWithEnvironment("production")).toBe("http://production.example");
  });

  it("APP_CONFIG_ENV がないときは app-config.local.json を選ぶ", () => {
    expect(loadWithEnvironment(undefined)).toBe("http://local.example");
  });

  it("production 以外の値では app-config.local.json を選ぶ", () => {
    expect(loadWithEnvironment("staging")).toBe("http://local.example");
  });
});
