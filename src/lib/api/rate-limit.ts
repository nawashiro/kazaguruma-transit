import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { dataManager } from "../db/data-manager";
import { logger } from "@/utils/logger";

const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
/**
 * 1時間あたりの上限。地点検索は入力の確定ごとに呼ばれるため、経路検索と
 * 同じ共有バケツでも通常の操作で使い切らない値を選ぶ。
 */
const RATE_LIMIT_MAX_REQUESTS = 600;
const DAILY_KEY_BYTES = 32;

const tokyoDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

type DailyKey = {
  date: string;
  key: Buffer;
};

let dailyKey: DailyKey | null = null;
let pendingCleanup: Promise<void> | null = null;

function getTokyoDate(now: number): string {
  return tokyoDateFormatter.format(now);
}

function clearOldRateLimits(): void {
  pendingCleanup = dataManager.clearRateLimits().finally(() => {
    pendingCleanup = null;
  });
}

async function hashClientIp(ip: string, now: number): Promise<string> {
  const date = getTokyoDate(now);
  if (!dailyKey || dailyKey.date !== date) {
    dailyKey = { date, key: randomBytes(DAILY_KEY_BYTES) };
    clearOldRateLimits();
  }
  const { key } = dailyKey;
  const cleanup = pendingCleanup;
  if (cleanup) {
    await cleanup;
  }
  return createHmac("sha256", key).update(ip).digest("hex");
}

export type RateLimitResult =
  | { allowed: true }
  | { allowed: false; error: string };

export function getClientIp(headers: Pick<Headers, "get">): string {
  const forwardedFor = headers.get("x-forwarded-for");
  return forwardedFor ? forwardedFor.split(",")[0].trim() : "0.0.0.0";
}

export async function checkRateLimit(ip: string): Promise<RateLimitResult> {
  try {
    await dataManager.init();
    const key = await hashClientIp(ip, Date.now());
    const info = await dataManager.getRateLimitByKey(key);
    if (info && Date.now() - info.lastAccess > RATE_LIMIT_WINDOW_MS) {
      await dataManager.resetRateLimit(key);
    } else if (info && info.count >= RATE_LIMIT_MAX_REQUESTS) {
      return { allowed: false, error: "レート制限を超えました。1時間後に再度お試しください。" };
    }
    await dataManager.incrementRateLimit(key);
    return { allowed: true };
  } catch (error) {
    logger.error("[RateLimit] 判定エラー:", error);
    return { allowed: false, error: "サーバーエラーが発生しました。しばらく経ってからお試しください。" };
  }
}
