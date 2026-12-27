jest.mock("server-only", () => ({}), { virtual: true });

import { runGetLicenses } from "../tools/licenses";
import { getLicensePagePayload } from "@/lib/license/licensePayload";

jest.mock("@/lib/config/app-config", () => ({
  appConfig: { appUrl: "https://kazaguruma-transit.nawashiro.dev" },
}));

jest.mock("@/lib/license/licensePayload", () => ({
  getLicensePagePayload: jest.fn(),
}));

describe("get_licenses ツール", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("ライセンスページと同じデータとURLを返す", async () => {
    const payload = {
      software: {
        name: "kazaguruma-transit",
        version: "2.10.1",
        license: "AGPL-3.0",
        author: "Nawashiro",
      },
      openData: [
        {
          id: "osm",
          name: "OpenStreetMap",
          licenseName: "ODbL-1.0",
          licenseUrl: "https://opendatacommons.org/licenses/odbl/",
        },
      ],
      dependencies: [
        { packageName: "next", version: "15.5.29", license: "MIT" },
      ],
      generatedAt: "2026-12-27T00:00:00.000Z",
    };
    jest.mocked(getLicensePagePayload).mockResolvedValue(payload);

    const output = await runGetLicenses();

    expect(output).toEqual({
      url: "https://kazaguruma-transit.nawashiro.dev/license",
      ...payload,
    });
  });

  it("取得の失敗はエラーにする", async () => {
    jest
      .mocked(getLicensePagePayload)
      .mockRejectedValue(new Error("license metadata failure"));

    await expect(runGetLicenses()).rejects.toThrow(/ライセンス/u);
  });
});
