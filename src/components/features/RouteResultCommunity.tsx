"use client";

import { Component, lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import RouteResultActions from "./RouteResultActions";
import RubyText from "@/lib/ruby/RubyText";
import { isDiscussionsEnabled } from "@/lib/config/discussion-config";
import type { RouteResultViewModel } from "@/lib/transit/route-result-model";
import type { RouteSearchQuery } from "@/lib/transit/route-search-query";
import type { PostWithStats } from "@/types/discussion";
import { logger } from "@/utils/logger";

const RouteResultMemo = lazy(() => import("./RouteResultMemo"));
const RouteResultBoard = lazy(() => import("./RouteResultBoard"));

class CommunityBoundary extends Component<
  { message: string; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    logger.error("停留所のアドバイス・掲示板表示エラー:", error);
  }

  render() {
    return this.state.failed ? (
      <p role="status"><RubyText>{this.props.message}</RubyText></p>
    ) : (
      this.props.children
    );
  }
}

interface RouteResultCommunityProps {
  routeInfo: RouteResultViewModel;
  query: RouteSearchQuery;
  /** アドバイスの下に続ける目的地の施設情報とトイレの節。 */
  children?: ReactNode;
}

function collectBusStops(routeInfo: RouteResultViewModel): string[] {
  return [
    ...new Set([
      routeInfo.originStop.stopName,
      routeInfo.destinationStop.stopName,
      ...routeInfo.routes.flatMap((route) =>
        (route.transfers ?? []).map(
          (transfer) => transfer.transferStop.stopName,
        ),
      ),
    ]),
  ];
}

/**
 * 経路直下のアドバイスから出力操作までの並び。アドバイスの取得結果はPDF出力にも渡す。
 * Nostrの初期化と取得はブラウザでだけ始め、失敗しても経路本文と出力操作を
 * 隠さない。
 */
export default function RouteResultCommunity({
  routeInfo,
  query,
  children,
}: RouteResultCommunityProps) {
  const discussionsEnabled = isDiscussionsEnabled();
  const busStops = useMemo(() => collectBusStops(routeInfo), [routeInfo]);
  const busStopsKey = JSON.stringify(busStops);
  const [memoState, setMemoState] = useState<{
    busStops: string[];
    data: Map<string, PostWithStats>;
  } | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const memoData =
    discussionsEnabled && memoState?.busStops === busStops
      ? memoState.data
      : new Map<string, PostWithStats>();
  const communityEnabled = mounted && discussionsEnabled;

  return (
    <div className="flex min-w-0 flex-col gap-4 text-base break-words">
      {communityEnabled && (
        <CommunityBoundary
          key={`memo-${busStopsKey}`}
          message="停留所のアドバイスを表示できません"
        >
          <Suspense fallback={null}>
            <RouteResultMemo busStops={busStops} onMemoData={setMemoState} />
          </Suspense>
        </CommunityBoundary>
      )}
      {children}
      {routeInfo.type !== "none" && (
        <RouteResultActions
          routeInfo={routeInfo}
          query={query}
          memoData={memoData}
        />
      )}
      {communityEnabled && (
        <CommunityBoundary
          key={`board-${busStopsKey}`}
          message="停留所の掲示板を表示できません"
        >
          <Suspense fallback={null}>
            <RouteResultBoard busStops={busStops} />
          </Suspense>
        </CommunityBoundary>
      )}
    </div>
  );
}
