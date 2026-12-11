import path from "node:path";
import type { NextConfig } from "next";

/**
 * Content-Security-Policy is intentionally NOT set here. Next.js App Router
 * streams page content through inline `<script>` tags (RSC flight data,
 * Suspense boundary resolution) and Turbopack's dev-mode HMR needs
 * `unsafe-eval` — a static `script-src 'self'` with no nonce blocks all of
 * that and hydrates to a blank page. The CSP is generated per-request with
 * a nonce in `src/proxy.ts` instead (the pattern Next.js's own docs
 * recommend: see node_modules/next/dist/docs/app/guides/content-security-policy.md).
 * A second, static CSP header here would AND together with that one and
 * defeat the nonce, so it must stay out of this file.
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), browsing-topics=(), interest-cohort=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Dev-only diagnostics badge is fixed to the viewport, not the page, so
  // it stays in the same corner across scroll position. The sticky header
  // (src/components/VaultApp.tsx) already occupies the top-right with the
  // theme toggle, so bottom-right keeps the indicator off both that and
  // the left-aligned contact form at the foot of the page.
  devIndicators: {
    position: "bottom-right",
  },
  turbopack: {
    // Pins the workspace root to this directory so Turbopack doesn't walk up
    // to a stray lockfile in a parent folder outside this Git repository.
    root: path.join(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "img.youtube.com",
        pathname: "/vi/**",
        search: "",
      },
      {
        protocol: "https",
        hostname: "i.ytimg.com",
        pathname: "/vi/**",
        search: "",
      },
    ],
    qualities: [75, 90],
  },
};

export default nextConfig;
