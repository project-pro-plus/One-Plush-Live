import type { NextConfig } from "next";

import { GA_ID, MEDIA_PUBLIC_URL, META_PIXEL_ID } from "./lib/config/app";

const DEV = process.env.NODE_ENV !== "production";
const origin = (u: string | undefined) => {
  try {
    return u && /^https?:/.test(u) ? new URL(u).origin : null;
  } catch {
    return null;
  }
};
const list = (...xs: (string | null | false | undefined)[]) => xs.filter(Boolean).join(" ");

/* Only the outside hosts the site really uses; analytics hosts only when their IDs are set. */
/** Where pictures are served: the R2 address, or /dev-media on a computer without R2 keys. */
const MEDIA_URL = !DEV || process.env.R2_ACCESS_KEY_ID ? MEDIA_PUBLIC_URL : "/dev-media";
const MEDIA = origin(MEDIA_URL);
const R2_UPLOAD = process.env.R2_ACCOUNT_ID ? `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : null;
const GA = !!GA_ID;
const META = !!META_PIXEL_ID;
const PAYHERE = "https://www.payhere.lk https://sandbox.payhere.lk";
const TURNSTILE = "https://challenges.cloudflare.com";

/**
 * Content-Security-Policy. Scripts may only come from this site, Turnstile and
 * (when switched on, after consent) Google Analytics / Meta. Inline scripts are
 * allowed without nonces: per-request nonces would make every page render on
 * each visit and switch off the pre-built pages (Next's CSP guide: "PPR is
 * incompatible" with nonces), which would make the store clearly slower.
 */
const csp = [
  "default-src 'self'",
  `script-src ${list("'self'", "'unsafe-inline'", DEV && "'unsafe-eval'", TURNSTILE, GA && "https://www.googletagmanager.com", META && "https://connect.facebook.net")}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src ${list("'self'", "data:", "blob:", MEDIA, GA && "https://www.googletagmanager.com https://*.google-analytics.com", META && "https://www.facebook.com")}`,
  "font-src 'self'",
  `connect-src ${list("'self'", MEDIA, R2_UPLOAD, TURNSTILE, GA && "https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com", META && "https://www.facebook.com https://connect.facebook.net")}`,
  `frame-src ${TURNSTILE}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  `media-src ${list("'self'", MEDIA)}`,
  "object-src 'none'",
  "base-uri 'self'",
  `form-action 'self' ${PAYHERE}`,
  "frame-ancestors 'none'",
  !DEV && "upgrade-insecure-requests",
]
  .filter(Boolean)
  .join("; ");

/** Security headers for every response. */
const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value:
      'camera=(), microphone=(), geolocation=(), payment=(self "https://www.payhere.lk" "https://sandbox.payhere.lk")',
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_MEDIA_URL: MEDIA_URL,
    // The Turnstile site key is public; either name works (the browser gets it at build time).
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || process.env.TURNSTILE_SITE_KEY || "",
  },
  poweredByHeader: false,
  reactStrictMode: true,

  // Next 16: Cache Components (PPR) + Partial Prefetching.
  cacheComponents: true,
  partialPrefetching: true,

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  // The dev server would otherwise print form values (passwords, addresses) in the terminal.
  logging: { serverFunctions: false },

  /* Image Rules — Section 12A.1 (Vercel free plan: keep transformations low). */
  images: {
    formats: ["image/webp"], // no AVIF: doubles transformations for a small gain
    deviceSizes: [640, 828, 1080, 1440, 1920],
    imageSizes: [64, 128, 256, 384],
    qualities: [75, 90], // 75 default; 90 only for hero + product main image
    minimumCacheTTL: 2678400, // 31 days
    // No remotePatterns on purpose: R2 images are NOT resized by Vercel. They are
    // pre-made WebP variants picked by the custom loader in components/media/media-image.tsx
    // (zero Vercel image transformations). Leaving the optimiser closed to remote hosts
    // also stops anyone using /_next/image to resize arbitrary images on our quota.
    // The optimiser stays available only for local files in /public.
  },

  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
      {
        source: "/video/:file",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      { source: "/offline.html", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default nextConfig;
