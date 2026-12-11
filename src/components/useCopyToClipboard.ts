"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type CopyState = "idle" | "copied" | "failed";

/**
 * Copies text with the async Clipboard API and falls back to a hidden
 * textarea + `execCommand("copy")` where the API is unavailable (older
 * browsers, non-secure origins). `state` flips to "copied"/"failed" for a
 * couple of seconds so the button can confirm the result; `key` tells
 * callers with several copy buttons which one fired.
 */
export function useCopyToClipboard(resetAfterMs = 2200): {
  readonly state: CopyState;
  readonly copiedKey: string | null;
  readonly copy: (text: string, key?: string) => Promise<boolean>;
} {
  const [state, setState] = useState<CopyState>("idle");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    },
    [],
  );

  const copy = useCallback(
    async (text: string, key = "default"): Promise<boolean> => {
      let ok = false;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
          ok = true;
        }
      } catch {
        ok = false;
      }
      if (!ok) {
        ok = legacyCopy(text);
      }
      setState(ok ? "copied" : "failed");
      setCopiedKey(key);
      if (timer.current) {
        clearTimeout(timer.current);
      }
      timer.current = setTimeout(() => {
        setState("idle");
        setCopiedKey(null);
      }, resetAfterMs);
      return ok;
    },
    [resetAfterMs],
  );

  return { state, copiedKey, copy };
}

function legacyCopy(text: string): boolean {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.className = "fixed -left-[9999px] top-0 opacity-0";
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  area.remove();
  return ok;
}
