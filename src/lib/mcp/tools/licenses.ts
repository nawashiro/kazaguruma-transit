import { appConfig } from "@/lib/config/app-config";
import { getLicensePagePayload } from "@/lib/license/licensePayload";
import type { LicensePagePayload } from "@/types/license";
import { buildLicenseUrl } from "../web-url";

const LICENSE_FAILED_MESSAGE =
  "ライセンス情報を取得できませんでした。時間をおいてお試しください。";

export type GetLicensesOutput = LicensePagePayload & { url: string };

export async function runGetLicenses(): Promise<GetLicensesOutput> {
  try {
    const payload = await getLicensePagePayload();
    return {
      url: buildLicenseUrl(appConfig.appUrl),
      ...payload,
    };
  } catch {
    throw new Error(LICENSE_FAILED_MESSAGE);
  }
}
