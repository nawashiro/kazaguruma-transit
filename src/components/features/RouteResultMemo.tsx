"use client";

import { useEffect } from "react";
import { BusStopMemo, getBusStopMemoData } from "@/components/discussion";
import type { PostWithStats } from "@/types/discussion";
import { logger } from "@/utils/logger";

export interface RouteMemoState {
  busStops: string[];
  data: Map<string, PostWithStats>;
}

interface RouteResultMemoProps {
  busStops: string[];
  onMemoData: (state: RouteMemoState) => void;
}

/** 経路の直下に出す停留所のアドバイス。取得した内容はPDF出力にも渡す。 */
export default function RouteResultMemo({
  busStops,
  onMemoData,
}: RouteResultMemoProps) {
  useEffect(() => {
    let active = true;
    async function loadMemos() {
      try {
        const data = await getBusStopMemoData(busStops);
        if (active) onMemoData({ busStops, data });
      } catch (error: unknown) {
        logger.error("停留所アドバイス取得エラー:", error);
      }
    }
    void loadMemos();
    return () => {
      active = false;
    };
  }, [busStops, onMemoData]);

  return <BusStopMemo busStops={busStops} />;
}
