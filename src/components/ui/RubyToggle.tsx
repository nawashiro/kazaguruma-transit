"use client";

import { useEffect, useState } from "react";

import {
  DEFAULT_RUBY_DISPLAY,
  loadRubyPreference,
  rubyDisplayAttribute,
  saveRubyPreference,
} from "@/lib/preferences/ruby-preference";
import RubyText from "@/lib/ruby/RubyText";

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
    <label
      htmlFor="ruby-toggle"
      className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center gap-2"
    >
      <span className="text-base">
        <RubyText>ルビ</RubyText>
      </span>
      <input
        id="ruby-toggle"
        type="checkbox"
        role="switch"
        className="toggle"
        checked={enabled}
        onChange={toggle}
      />
    </label>
  );
}
