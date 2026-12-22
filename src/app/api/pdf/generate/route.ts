import { NextRequest, NextResponse } from "next/server";
import { appRouterRateLimitMiddleware } from "../../../../lib/api/rate-limit-middleware";
import { logger } from "../../../../utils/logger";
import { renderRouteSheet } from "../../../../lib/pdf/route-sheet";
import { resolveNearbyToilets } from "../../../../lib/location/nearby-toilets";
import { createTileFetcher } from "../../../../lib/pdf/map-tiles";
import {
  PRINT_MAP_TIMEOUT_MS,
  resolvePrintTileDirectory,
} from "../../../../lib/pdf/tile-paths";
import { resolvePrintFontDirectory } from "../../../../lib/pdf/font-paths";
import type { GeneratePdfRequest } from "../../../../lib/pdf/request";

interface PdfGenerationError {
  message: string;
  code?: string;
}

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

    logger.log("PDF生成API開始");

    let requestData: GeneratePdfRequest;
    try {
      requestData = (await req.json()) as GeneratePdfRequest;
      logger.log("リクエストJSONパース成功");
    } catch (error) {
      logger.error("リクエストJSONのパースエラー:", error);
      return NextResponse.json(
        { success: false, error: "無効なリクエスト形式です" },
        { status: 400 },
      );
    }

    if (
      !requestData.originStop ||
      !requestData.destinationStop ||
      !requestData.routes
    ) {
      logger.log("必須データ不足:", {
        hasOriginStop: !!requestData.originStop,
        hasDestinationStop: !!requestData.destinationStop,
        hasRoutes: !!requestData.routes,
      });
      return NextResponse.json(
        { success: false, error: "必要なデータが不足しています" },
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
        renderRouteSheet(requestData, {
          fontDirectory: resolvePrintFontDirectory(),
          tiles,
          withMap: requestData.type !== "none",
          resolveToilets: resolveNearbyToilets,
        }),
        PRINT_MAP_TIMEOUT_MS,
      );
    } catch (error: unknown) {
      const detail = error as PdfGenerationError;
      logger.error("PDF生成エラー:", detail.message);
      return NextResponse.json(
        {
          success: false,
          error: requestData.type === "none"
            ? "PDF生成に失敗しました。時間をおいて再度お試しください。"
            : "地図を描画できなかったため、PDFを生成できませんでした。時間をおいて再度お試しください。",
        },
        { status: 500 },
      );
    }

    const fileName = `route_${requestData.originStop.stopName}_to_${requestData.destinationStop.stopName}.pdf`;
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(fileName)}"`,
        "Cache-Control": "no-cache",
      },
    });
  } catch (error) {
    logger.error("PDF生成エラー:", error);
    if (error instanceof Error) {
      logger.error("エラースタック:", error.stack);
    }
    return NextResponse.json(
      {
        success: false,
        error: "PDF生成中にエラーが発生しました。時間をおいて再度お試しください。",
      },
      { status: 500 },
    );
  }
}
