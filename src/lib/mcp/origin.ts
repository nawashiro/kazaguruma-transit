/**
 * MCPのOriginヘッダ検証。ブラウザからのDNSリバインディングを防ぐため、
 * appUrlのオリジンとローカル開発のオリジンだけを許可する。
 */
const LOCAL_ORIGIN_PATTERN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/u;

export function isAllowedOrigin(origin: string, appUrl: string): boolean {
  const normalized = origin.trim();
  if (LOCAL_ORIGIN_PATTERN.test(normalized)) {
    return true;
  }
  try {
    return normalized === new URL(appUrl).origin;
  } catch {
    return false;
  }
}
