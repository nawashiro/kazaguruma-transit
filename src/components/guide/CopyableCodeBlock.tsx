"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Clipboard } from "lucide-react";

import { logger } from "@/utils/logger";

const RESET_MS = 2000;

type CopyState = "idle" | "copied" | "failed";

const STATUS_TEXT: Record<CopyState, string> = {
  idle: "",
  copied: "コピーしました",
  failed: "コピーできませんでした",
};

const BUTTON_LABEL: Record<CopyState, string> = {
  idle: "文面をコピー",
  copied: "コピーしました",
  failed: "文面をコピー",
};

interface Props {
  value: string;
}

export default function CopyableCodeBlock({ value }: Props) {
  const [state, setState] = useState<CopyState>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  const scheduleReset = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), RESET_MS);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setState("copied");
    } catch (error) {
      logger.error("Failed to copy code block:", error);
      setState("failed");
    }
    scheduleReset();
  };

  return (
    <div className="space-y-2">
      <div className="relative">
        <pre className="overflow-x-hidden whitespace-pre-wrap break-words rounded-box bg-base-200 p-4 pr-16 text-base">
          <code className="whitespace-pre-wrap break-words text-base">
            {value}
          </code>
        </pre>
        <button
          type="button"
          onClick={handleCopy}
          className="absolute top-2 right-2 inline-flex shrink-0 min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-base-200 dark:rounded-sm p-2 transition-colors hover:bg-base-300 focus-visible:bg-base-300 text-base"
          aria-label={BUTTON_LABEL[state]}
          title="クリップボードにコピー"
        >
          {state === "copied" ? (
            <Check className="h-5 w-5 text-success" aria-hidden="true" />
          ) : (
            <Clipboard
              className="h-5 w-5 text-base-content/60"
              aria-hidden="true"
            />
          )}
        </button>
      </div>
      <p role="status" aria-live="polite" className="text-base">
        {STATUS_TEXT[state]}
      </p>
    </div>
  );
}
