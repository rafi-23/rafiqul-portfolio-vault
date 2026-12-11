"use client";

import { useSyncExternalStore, type CSSProperties } from "react";

function subscribe(): () => void {
  return () => {};
}

/**
 * `false` during SSR and the hydration render, `true` afterwards.
 *
 * Why: the production CSP (src/proxy.ts) nonce-locks styles, and a nonce
 * can't apply to `style="…"` attributes in server HTML — browsers drop
 * them. Purely cosmetic inline styles (per-element animation delays and
 * durations in the decorative motion layers) are therefore only applied
 * once hydrated, when React sets them through the CSSOM, which CSP allows.
 * Never use this for layout-critical styles — use classes for those.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

/**
 * Returns a builder for cosmetic animation timing styles that yields
 * `undefined` until hydrated (see `useHydrated` for the CSP rationale).
 */
export function useMotionTiming(): (delaySeconds: number, extra?: CSSProperties) => CSSProperties | undefined {
  const hydrated = useHydrated();
  return (delaySeconds, extra) => (hydrated ? { animationDelay: `${delaySeconds}s`, ...extra } : undefined);
}
