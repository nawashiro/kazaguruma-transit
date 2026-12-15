import { logger } from "@/utils/logger";

/** 既存の利用者の設定を引き継ぐため、キー名はルビフル時代のままにする。 */
export const RUBY_PREFERENCE_KEY = "rubyful-display-preference";
export const DEFAULT_RUBY_DISPLAY = true;

export type RubyPreference = boolean;
export type RubyPreferenceStorageValue = "true" | "false";

export function isLocalStorageAvailable(): boolean {
  try {
    const test = "__localStorage_test__";
    localStorage.setItem(test, test);
    localStorage.removeItem(test);
    return true;
  } catch {
    return false;
  }
}

export function loadRubyPreference(): boolean {
  if (!isLocalStorageAvailable()) {
    logger.warn("localStorage is not available, using default value");
    return DEFAULT_RUBY_DISPLAY;
  }

  try {
    const stored = localStorage.getItem(RUBY_PREFERENCE_KEY);
    if (stored === null) return DEFAULT_RUBY_DISPLAY;
    if (stored !== "true" && stored !== "false") {
      logger.warn(`Invalid ruby preference value: ${stored}, using default`);
      return DEFAULT_RUBY_DISPLAY;
    }
    return stored === "true";
  } catch (error) {
    logger.error("Failed to load ruby preference:", error);
    return DEFAULT_RUBY_DISPLAY;
  }
}

export function saveRubyPreference(isEnabled: boolean): boolean {
  if (!isLocalStorageAvailable()) {
    logger.warn("localStorage is not available, cannot save preference");
    return false;
  }

  try {
    localStorage.setItem(RUBY_PREFERENCE_KEY, String(isEnabled));
    return true;
  } catch (error) {
    logger.error("Failed to save ruby preference:", error);
    return false;
  }
}

/** ルビ表示の状態を表す`<html>`の属性値。 */
export function rubyDisplayAttribute(enabled: boolean): "on" | "off" {
  return enabled ? "on" : "off";
}

/**
 * 初回描画の前に`<html>`の属性を設定するスクリプト。保存値を読めないときは
 * ルビを有効にする。
 */
export function rubyPreferenceBootstrapScript(): string {
  const key = JSON.stringify(RUBY_PREFERENCE_KEY);
  return `try { document.documentElement.dataset.ruby = localStorage.getItem(${key}) === "false" ? "off" : "on"; } catch (error) { document.documentElement.dataset.ruby = "on"; }`;
}
