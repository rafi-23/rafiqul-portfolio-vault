"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";

type Theme = "light" | "dark";

const THEME_STORAGE_KEY = "theme";
const THEME_CHANGE_EVENT = "theme-preference-change";

function readTheme(): Theme {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark") {
      return stored;
    }
  } catch {
    // Storage unavailable (private mode, disabled storage) — fall through to the media query.
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function subscribe(onStoreChange: () => void): () => void {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", onStoreChange);
  window.addEventListener(THEME_CHANGE_EVENT, onStoreChange);
  return () => {
    media.removeEventListener("change", onStoreChange);
    window.removeEventListener(THEME_CHANGE_EVENT, onStoreChange);
  };
}

function getServerSnapshot(): Theme {
  return "light";
}

/**
 * Defaults to the OS preference via CSS (`prefers-color-scheme` in
 * globals.css) with zero JS needed on first visit. A manual override is
 * persisted to localStorage; `useSyncExternalStore` (rather than
 * state-in-an-effect) keeps this component's render consistent with that
 * external, browser-only source of truth. CSP intentionally has no
 * `unsafe-inline` for scripts, so a nonce-free inline no-flash script
 * isn't an option — this is the accepted tradeoff (see globals.css).
 */
interface ThemeToggleProps {
  /** `"dark"` renders light-on-obsidian, for the fixed-dark navbar. */
  readonly variant?: "default" | "dark";
}

export function ThemeToggle({ variant = "default" }: ThemeToggleProps) {
  const theme = useSyncExternalStore(subscribe, readTheme, getServerSnapshot);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  function toggleTheme(): void {
    const next: Theme = theme === "dark" ? "light" : "dark";
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage failures; dispatching the event below still updates this view.
    }
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      className={
        variant === "dark"
          ? "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/75 transition-colors hover:bg-white/10 hover:text-white"
          : "ed-btn ed-btn-icon shrink-0 border-border text-muted hover:text-foreground"
      }
    >
      {theme === "dark" ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
    </button>
  );
}
