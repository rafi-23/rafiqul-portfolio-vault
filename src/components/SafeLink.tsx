import type { ReactNode } from "react";
import { isSafeUrl, SAFE_EXTERNAL_LINK_REL, type IsSafeUrlOptions } from "@/security/urlGuard";

interface SafeLinkProps {
  readonly href: string;
  readonly children: ReactNode;
  readonly className?: string;
  readonly download?: string | boolean;
  readonly allowedProtocols?: IsSafeUrlOptions["allowedProtocols"];
}

/**
 * Renders an `<a>` only if `href` passes `isSafeUrl` — every externally-
 * sourced link in this app should go through this component rather than a
 * bare `<a>`, per the URL-allow-listing rule in CLAUDE.md. Root-relative
 * paths (`/documents/...`) are structurally safe (no URL scheme is even
 * possible in a string starting with `/`) and are trusted directly; they
 * were already validated against the HTTPS-only allowlist at the data
 * layer in `src/data/vaultSchema.ts`.
 */
export function SafeLink({ href, children, className, download, allowedProtocols }: SafeLinkProps) {
  // "/path" only — "//host" and "/\\host" are protocol-relative to browsers
  // (they navigate off-site), so they must go through isSafeUrl like any URL.
  const isRootRelative = /^\/(?![/\\])/.test(href);
  const safe = isRootRelative || isSafeUrl(href, allowedProtocols ? { allowedProtocols } : undefined);

  if (!safe) {
    return (
      <span className={className} aria-disabled="true" title="Link blocked: unsafe URL">
        {children}
      </span>
    );
  }

  const isExternal = !isRootRelative;

  return (
    <a
      href={href}
      className={className}
      download={download}
      {...(isExternal ? { target: "_blank", rel: SAFE_EXTERNAL_LINK_REL } : {})}
    >
      {children}
    </a>
  );
}
