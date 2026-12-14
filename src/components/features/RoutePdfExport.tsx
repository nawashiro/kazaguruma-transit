"use client";

import React, { useState } from "react";
import { logger } from "@/utils/logger";
import { track } from "@/lib/analytics/tracking";
import { Departure } from "@/types/core";
import type { RoutePlaceDisplay } from "@/lib/transit/route-place-display";
import type { PostWithStats } from "@/types/discussion";
import Button from "@/components/ui/Button";
import { Download } from "lucide-react";
import RubyText from "@/lib/ruby/RubyText";

// IntegratedRouteDisplayと同様の型定義を使用
interface StopInfo {
  stopId: string;
  stopName: string;
  distance: number;
  stop_lat?: number;
  stop_lon?: number;
  lat?: number;
  lng?: number;
  /** 徒歩ネットワークから求めた徒歩時間（分）。紙面の地点行の時刻に使う。 */
  walkingTimeMinutes?: number;
}

interface RouteInfo {
  routeId: string;
  routeName: string;
  routeShortName: string;
  routeLongName: string;
  routeColor: string;
  routeTextColor: string;
  departureTime?: string;
  arrivalTime?: string;
  stopCount?: number;
  transfers?: {
    transferStop: {
      stopId: string;
      stopName: string;
      stopLat: number;
      stopLon: number;
    };
    nextRoute: RouteInfo;
  }[];
}

interface RoutePdfExportProps {
  originStop: StopInfo;
  destinationStop: StopInfo;
  routes: RouteInfo[];
  type: "direct" | "transfer" | "none";
  transfers: number;
  departures?: Departure[];
  message?: string;
  originLat?: number;
  originLng?: number;
  destLat?: number;
  destLng?: number;
  selectedDateTime?: string;
  memoData?: Map<string, PostWithStats>;
  /** 徒歩区間の折れ線。地図に実線で描く。 */
  walkPaths?: {
    originToStop?: Array<[number, number]>;
    stopToDestination?: Array<[number, number]>;
  };
  /** 出発地の地点行の表記。 */
  originPlace?: RoutePlaceDisplay;
  /** 目的地の地点行の表記。 */
  destinationPlace?: RoutePlaceDisplay;
  /** 出発地から乗車停留所までの徒歩距離（メートル）。 */
  originWalkMeters?: number;
  /** 降車停留所から目的地までの徒歩距離（メートル）。 */
  destinationWalkMeters?: number;
  originWalkHasSteps?: boolean;
  destinationWalkHasSteps?: boolean;
  originWalkHasSteepSlope?: boolean;
  destinationWalkHasSteepSlope?: boolean;
}

// PDF出力機能を提供するメインコンポーネント
const RoutePdfExport: React.FC<RoutePdfExportProps> = (props) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  // サーバーサイドPDF生成APIを呼び出す関数
  const handleGeneratePdf = async () => {
    track("result_action", { action: "pdf" });
    try {
      setIsGenerating(true);
      setPdfError(null);

      if (!props.routes || props.routes.length === 0) {
        throw new Error("有効な経路情報がありません");
      }

      // PDFデータを作成するAPIを呼び出す
      logger.log("PDF生成APIを呼び出します");
      const response = await fetch("/api/pdf/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          originStop: props.originStop,
          destinationStop: props.destinationStop,
          routes: props.routes,
          type: props.type,
          transfers: props.transfers,
          originLat: props.originLat,
          originLng: props.originLng,
          destLat: props.destLat,
          destLng: props.destLng,
          selectedDateTime: props.selectedDateTime,
          walkPaths: props.walkPaths,
          memoData: props.memoData ? Object.fromEntries(props.memoData) : undefined,
          originPlace: props.originPlace
            ? { ...props.originPlace }
            : undefined,
          destinationPlace: props.destinationPlace
            ? { ...props.destinationPlace }
            : undefined,
          originWalkMeters: props.originWalkMeters,
          destinationWalkMeters: props.destinationWalkMeters,
          originWalkHasSteps: props.originWalkHasSteps,
          destinationWalkHasSteps: props.destinationWalkHasSteps,
          originWalkHasSteepSlope: props.originWalkHasSteepSlope,
          destinationWalkHasSteepSlope: props.destinationWalkHasSteepSlope,
        }),
      });

      if (!response.ok) {
        // エラーレスポンスのJSONを取得
        try {
          const errorData = await response.json();
          logger.error("PDF生成エラー:", errorData);
          setPdfError(errorData.error || "PDF生成に失敗しました");
        } catch {
          // JSONとしてパースできない場合はステータステキストを使用
          setPdfError(`PDF生成に失敗しました (${response.status})`);
        }
        return;
      }

      // レスポンスがPDFの場合、blobとして取得しダウンロード
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);

      // ダウンロードリンクを作成して自動クリック
      const a = document.createElement("a");
      a.style.display = "none";
      a.href = url;
      a.download = `乗換案内_${props.originStop.stopName}_${props.destinationStop.stopName}.pdf`;
      document.body.appendChild(a);
      try {
        a.click();
      } finally {
        // ブラウザ拡張などが先にリンクを除去しても例外にしない。
        a.remove();
        window.URL.revokeObjectURL(url);
      }
    } catch (error) {
      logger.error("PDF生成エラー:", error);
      setPdfError(
        error instanceof Error
          ? error.message
          : "PDF生成中にエラーが発生しました"
      );
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <>
      {pdfError && (
        <div
          role="alert"
          className="alert alert-error alert-soft mt-4 text-base-content!"
        >
          <p><RubyText>PDF生成エラー: {pdfError}</RubyText></p>
        </div>
      )}
      <Button
        onClick={handleGeneratePdf}
        disabled={isGenerating}
        loading={isGenerating}
      >
        <Download
          className={`mr-2 h-5 w-5 ${isGenerating ? "hidden" : ""}`}
          aria-hidden="true"
        />
        印刷する
      </Button>
    </>
  );
};

export default RoutePdfExport;
