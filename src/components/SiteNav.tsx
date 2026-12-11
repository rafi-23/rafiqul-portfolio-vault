"use client";

import { LayoutDashboard, Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { CurtainToggle } from "./BackgroundCurtain";
import { ThemeToggle } from "./ThemeToggle";

export interface SiteNavItem {
  /** In-page anchor target, without the leading `#`. */
  readonly anchor: string;
  readonly label: string;
}

interface SiteNavProps {
  readonly name: string;
  readonly items: readonly SiteNavItem[];
}

/** "Md Rafiqul Islam" → "MR": first letters of the first two words. */
function toMonogram(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Floating obsidian pill navigation. Desktop: links split either side of a
 * centred monogram badge, with theme + admin controls at the end. Mobile:
 * monogram + a disclosure button that opens the same links in a panel.
 * Items are computed by the parent from the admin-configured, visible
 * sections, so the nav never links to a section that isn't rendered.
 */
export function SiteNav({ name, items }: SiteNavProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const monogram = toMonogram(name);

  const splitAt = Math.ceil(items.length / 2);
  const leftItems = items.slice(0, splitAt);
  const rightItems = items.slice(splitAt);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const brand = (
    <a
      href="#main-content"
      aria-label={`${name} — back to top`}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-track text-sm font-bold tracking-tight text-brand-foreground ring-4 ring-track/25 transition-[transform,box-shadow] hover:scale-105 motion-reduce:hover:scale-100"
    >
      {monogram}
    </a>
  );

  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-40 flex justify-center px-3 sm:top-5">
      <nav
        aria-label="Primary"
        className="sc-obsidian pointer-events-auto w-full max-w-3xl rounded-[28px] border border-white/10 p-1.5 shadow-[0_18px_50px_-20px_rgb(0_0_0/0.55)] md:w-auto md:rounded-full"
      >
        {/* Desktop */}
        <div className="hidden items-center gap-1 md:flex">
          <ul className="flex items-center gap-0.5">
            {leftItems.map((item) => (
              <li key={item.anchor}>
                <a href={`#${item.anchor}`} className="sc-nav-link block">
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="px-2">{brand}</div>
          <ul className="flex items-center gap-0.5">
            {rightItems.map((item) => (
              <li key={item.anchor}>
                <a href={`#${item.anchor}`} className="sc-nav-link block">
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
          <span aria-hidden="true" className="mx-1.5 h-6 w-px bg-white/15" />
          <CurtainToggle variant="dark" />
          <ThemeToggle variant="dark" />
          <Link
            href="/admin"
            aria-label="Admin dashboard"
            title="Admin dashboard"
            className="flex h-9 w-9 items-center justify-center rounded-full text-white/75 transition-colors hover:bg-white/10 hover:text-white"
          >
            <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Mobile */}
        <div className="flex items-center justify-between gap-2 md:hidden">
          {brand}
          <p className="truncate text-sm font-semibold text-white/90">{name}</p>
          <div className="flex items-center gap-1">
            <CurtainToggle variant="dark" />
            <ThemeToggle variant="dark" />
            <button
              ref={toggleRef}
              type="button"
              aria-expanded={open}
              aria-controls={panelId}
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((value) => !value)}
              className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 hover:bg-white/10 hover:text-white"
            >
              {open ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
        {open && (
          <div id={panelId} className="md:hidden">
            <ul className="mt-1.5 grid gap-0.5 border-t border-white/10 px-1 pt-2 pb-1">
              {items.map((item) => (
                <li key={item.anchor}>
                  <a href={`#${item.anchor}`} onClick={() => setOpen(false)} className="sc-nav-link block">
                    {item.label}
                  </a>
                </li>
              ))}
              <li>
                <Link href="/admin" onClick={() => setOpen(false)} className="sc-nav-link flex items-center gap-2">
                  <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                  Admin
                </Link>
              </li>
            </ul>
          </div>
        )}
      </nav>
    </header>
  );
}
