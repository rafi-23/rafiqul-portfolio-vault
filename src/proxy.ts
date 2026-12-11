import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_SESSION_COOKIE, verifySessionToken } from "@/lib/adminSession";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

/**
 * Generous ceiling for authenticated dashboard usage (tab switches fire
 * several fetches at once) — this isn't meant to catch normal use, only to
 * blunt automated abuse if a session cookie is ever stolen or guessed. The
 * much stricter passcode-guessing limit lives on `/api/admin/login` itself.
 */
const ADMIN_API_RATE_LIMIT_MAX = 120;
const ADMIN_API_RATE_LIMIT_WINDOW_MS = 60 * 1000;

/**
 * Builds a per-request Content-Security-Policy with a fresh nonce. Next.js
 * parses the `nonce-*` token out of this header during SSR and attaches it
 * automatically to every script/style tag it generates itself (RSC flight
 * data, framework chunks, Tailwind's inline critical CSS) — see
 * node_modules/next/dist/docs/app/guides/content-security-policy.md.
 * `'strict-dynamic'` means a plain `'self'` would be ignored for scripts
 * anyway, but is kept for browsers that don't support it. `'unsafe-eval'`
 * is dev-only: React uses it to reconstruct server error stacks in the
 * browser and isn't used by React or Next.js in production.
 */
function buildContentSecurityPolicy(nonce: string): string {
  const isDev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' ${isDev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "media-src 'self' https:",
    "frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
    "upgrade-insecure-requests",
  ].join("; ");
}

/**
 * Guards every `/api/admin/*` route except the login endpoint itself
 * (which must stay reachable to log in), and attaches a nonce-based CSP
 * to every page request. The `/admin` page handles its own auth check
 * (renders a login form vs. the dashboard) rather than being redirected
 * here, so unauthenticated visitors get a normal page instead of a bare
 * redirect loop.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/api/admin/login") {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/admin/")) {
    const ip = getClientIp(request.headers);
    const rateLimit = checkRateLimit(`admin-api:${ip}`, ADMIN_API_RATE_LIMIT_MAX, ADMIN_API_RATE_LIMIT_WINDOW_MS);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { ok: false, error: "Too many requests. Please slow down." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(rateLimit.retryAfterMs / 1000)) } },
      );
    }

    const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    if (!verifySessionToken(token)) {
      return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const contentSecurityPolicy = buildContentSecurityPolicy(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", contentSecurityPolicy);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", contentSecurityPolicy);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
