"use client";

import { useState } from "react";
import { Download } from "lucide-react";

import Button from "@/components/ui/Button";
import type { LocationAccess } from "@/lib/location/location-access";
import { track } from "@/lib/analytics/tracking";
import { logger } from "@/utils/logger";
import RubyText from "@/lib/ruby/RubyText";

const SHEET_ENDPOINT = "/api/pdf/location-access";
const DEFAULT_ERROR = "PDFの生成に失敗しました。時間をおいて再度お試しください。";

interface LocationAccessSheetExportProps {
  facilityName: string;
  access: LocationAccess;
}

/** 場所詳細の最寄りのバス停から、A4一枚のアクセス紙面をダウンロードする。 */
export function LocationAccessSheetExport({
  facilityName,
  access,
}: LocationAccessSheetExportProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (isGenerating) {
      return;
    }
    track("result_action", { action: "location" });
    setIsGenerating(true);
    setError(null);

    try {
      const response = await fetch(SHEET_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          facilityName,
          stopName: access.stop.name,
          walkMeters: access.walkMeters,
          hasSteps: access.hasSteps,
          hasSteepSlope: access.hasSteepSlope,
          stop: { lat: access.stop.lat, lon: access.stop.lng },
          facility: access.facility,
          path: access.path,
        }),
      });

      if (!response.ok) {
        setError(await readError(response));
        return;
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.style.display = "none";
      link.href = url;
      link.download = `アクセス_${access.stop.name}_${facilityName}.pdf`;
      document.body.appendChild(link);
      try {
        link.click();
      } finally {
        link.remove();
        window.URL.revokeObjectURL(url);
      }
    } catch (cause) {
      logger.error("場所のアクセス紙面の生成エラー:", cause);
      setError(DEFAULT_ERROR);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <>
      {error !== null && (
        <div role="alert" className="alert alert-error alert-soft mt-2 text-base-content!">
          <p><RubyText>{error}</RubyText></p>
        </div>
      )}
      <Button
        onClick={handleGenerate}
        disabled={isGenerating}
        loading={isGenerating}
        secondary
      >
        <Download
          className={`mr-2 h-5 w-5 ${isGenerating ? "hidden" : ""}`}
          aria-hidden="true"
        />
        印刷する
      </Button>
    </>
  );
}

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown };
    return typeof body.error === "string" && body.error.length > 0
      ? body.error
      : DEFAULT_ERROR;
  } catch {
    return DEFAULT_ERROR;
  }
}
