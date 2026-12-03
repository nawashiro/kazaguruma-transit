"use client";

import { BusStopDiscussion } from "@/components/discussion";

/** 出力操作の後に置く停留所の掲示板。 */
export default function RouteResultBoard({
  busStops,
}: {
  busStops: string[];
}) {
  return (
    <BusStopDiscussion
      busStops={busStops}
      className="border-t border-gray-200 dark:border-gray-700 pt-8"
    />
  );
}
