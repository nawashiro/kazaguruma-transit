"use client";

import { useEffect, useState } from "react";

import {
  DEFAULT_RUBY_DISPLAY,
  loadRubyPreference,
  rubyDisplayAttribute,
  saveRubyPreference,
} from "@/lib/preferences/ruby-preference";

/**
 * ルビ表示の切り替え。`<html>`の属性を変えるだけで、本文の再解析や再描画をしない。
 * 表示する文字は属性に応じてCSSが選ぶため、保存値は初回描画の前に反映される。
 */
export default function RubyToggle() {
  const [enabled, setEnabled] = useState<boolean>(DEFAULT_RUBY_DISPLAY);

  useEffect(() => {
    setEnabled(loadRubyPreference());
  }, []);

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    document.documentElement.dataset.ruby = rubyDisplayAttribute(next);
    saveRubyPreference(next);
  };

  return (
    <button
      type="button"
      className="my-toggle min-h-[44px] min-w-[44px] text-base"
      aria-pressed={enabled}
      onClick={toggle}
    >
      <span className="ruby-toggle-on">ルビ ON</span>
      <span className="ruby-toggle-off">ルビ OFF</span>
    </button>
  );
}
