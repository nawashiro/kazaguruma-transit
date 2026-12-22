import { NextRequest, NextResponse } from "next/server";
import { appRouterRateLimitMiddleware } from "../../../../lib/api/rate-limit-middleware";
import { logger } from "../../../../utils/logger";
import { renderLocationAccessSheet } from "../../../../lib/pdf/location-sheet";
import { resolveNearbyToilets } from "../../../../lib/location/nearby-toilets";
import { parseLocationAccessSheetRequest } from "../../../../lib/pdf/location-access-request";
import { createTileFetcher } from "../../../../lib/pdf/map-tiles";
import {
  PRINT_MAP_TIMEOUT_MS,
  resolvePrintTileDirectory,
} from "../../../../lib/pdf/tile-paths";
import { resolvePrintFontDirectory } from "../../../../lib/pdf/font-paths";

const INVALID_REQUEST_MESSAGE = "場所のアクセス紙面の要求が不正です";
const REQUIRED_DATA_MESSAGE = "必要なデータが不足しています";
const MAP_FAILURE_MESSAGE =
  "地図を描画できなかったため、PDFを生成できませんでした。時間をおいて再度お試しください。";
const GENERATION_FAILURE_MESSAGE =
  "PDF生成に失敗しました。時間をおいて再度お試しください。";

/** 地図の描画を、上限時間で打ち切る。 */
async function withTimeout<T>(
  work: Promise<T>,
  milliseconds: number,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error("map-timeout")),
          milliseconds,
        );
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export async function POST(req: NextRequest) {
  try {
    const limitResponse = await appRouterRateLimitMiddleware(req);
    if (limitResponse) {
      return limitResponse;
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch (error) {
      logger.error("場所のアクセス紙面のJSONパースエラー:", error);
      return NextResponse.json(
        { success: false, error: INVALID_REQUEST_MESSAGE },
        { status: 400 },
      );
    }

    const parsed = parseLocationAccessSheetRequest(body);
    if (parsed.status === "invalid") {
      logger.log("場所のアクセス紙面の要求が不正:", parsed.message);
      return NextResponse.json(
        { success: false, error: REQUIRED_DATA_MESSAGE },
        { status: 400 },
      );
    }

    const tiles = createTileFetcher({
      cacheDirectory: resolvePrintTileDirectory(),
      fetch: (uri, init) => fetch(uri, init),
    });

    let pdf: Buffer;
    try {
      pdf = await withTimeout(
        renderLocationAccessSheet(parsed.request, {
          fontDirectory: resolvePrintFontDirectory(),
          tiles,
          resolveToilets: resolveNearbyToilets,
        }),
        PRINT_MAP_TIMEOUT_MS,
      );
    } catch (error) {
      logger.error("場所のアクセス紙面の生成エラー:", error);
      return NextResponse.json(
        { success: false, error: MAP_FAILURE_MESSAGE },
        { status: 500 },
      );
    }

    const fileName = `access_${parsed.request.stopName}_to_${parsed.request.facilityName}.pdf`;
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(fileName)}"`,
        "Cache-Control": "no-cache",
      },
    });
  } catch (error) {
    logger.error("場所のアクセス紙面の生成エラー:", error);
    return NextResponse.json(
      { success: false, error: GENERATION_FAILURE_MESSAGE },
      { status: 500 },
    );
  }
}
