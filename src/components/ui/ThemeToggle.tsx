"use client";
import { useEffect, useState } from "react";

import RubyText from "@/lib/ruby/RubyText";

const LIGHT_THEME = "kazaguruma-light";
const DARK_THEME = "kazaguruma-dark";

/**
 * ダークモードとライトモードを切り替えるトグルボタン
 */
export default function ThemeToggle() {
  const [isDarkMode, setIsDarkMode] = useState(false);

  // 初期化時にlocalStorageからテーマ設定を読み込む
  useEffect(() => {
    // localStorageからテーマ設定を取得
    const savedTheme = localStorage.getItem("theme");
    // システムのテーマ設定を確認
    const systemPrefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)"
    ).matches;

    // localStorageに保存されている場合はその値を使用、なければシステム設定を使用
    const initialIsDark = savedTheme
      ? savedTheme === "dark"
      : systemPrefersDark;
    setIsDarkMode(initialIsDark);

    // HTML要素のdata-theme属性を設定
    document.documentElement.setAttribute(
      "data-theme",
      initialIsDark ? DARK_THEME : LIGHT_THEME
    );
  }, []);

  // テーマ切り替え処理
  const toggleTheme = () => {
    const newTheme = !isDarkMode;
    setIsDarkMode(newTheme);

    // HTML要素のdata-theme属性を更新
    document.documentElement.setAttribute(
      "data-theme",
      newTheme ? DARK_THEME : LIGHT_THEME
    );

    // localStorageに設定を保存
    localStorage.setItem("theme", newTheme ? "dark" : "light");
  };

  return (
    <label
      htmlFor="theme-toggle"
      className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center gap-2"
    >
      <span className="text-base">
        <RubyText>テーマ</RubyText>
      </span>
      <input
        id="theme-toggle"
        type="checkbox"
        role="switch"
        checked={isDarkMode}
        onChange={toggleTheme}
        className="toggle"
      />
    </label>
  );
}
