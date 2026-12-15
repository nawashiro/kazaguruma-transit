import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import LicensePage from "@/app/license/page";

jest.mock("@/lib/license/licensePayload", () => ({
  getLicensePagePayload: jest.fn(),
}));

const { getLicensePagePayload } = jest.requireMock(
  "@/lib/license/licensePayload",
) as { getLicensePagePayload: jest.Mock };

const baseSoftware = {
  name: "kazaguruma-transit",
  version: "2.5.2",
  license: "AGPL-3.0",
  author: "Nawashiro",
};

describe("LicensePage software metadata rendering", () => {
  it("hides repository and funding when they are missing", async () => {
    getLicensePagePayload.mockResolvedValue({
      software: { ...baseSoftware, repository: undefined, funding: undefined },
      openData: [],
      dependencies: [],
    });

    render(await LicensePage());

    expect(screen.queryByText("リポジトリ")).toBeNull();
    expect(
      screen.queryByRole("rowheader", { name: "ご支援はこちらから" }),
    ).toBeNull();
  });

  it("shows repository and funding when they are present", async () => {
    getLicensePagePayload.mockResolvedValue({
      software: {
        ...baseSoftware,
        repository: "https://github.com/nawashiro/kazaguruma-transit",
        funding: ["https://ko-fi.com/nawashiro"],
      },
      openData: [],
      dependencies: [],
    });

    render(await LicensePage());

    expect(screen.getByText("リポジトリ")).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: "https://github.com/nawashiro/kazaguruma-transit",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("rowheader", { name: "ご支援はこちらから" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "https://ko-fi.com/nawashiro" }),
    ).toBeInTheDocument();
  });
});
