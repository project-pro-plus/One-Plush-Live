import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_IP_ALLOWLIST } from "@/lib/config/app";

/**
 * Proxy (Next 16's renamed middleware) — a FAST first gate only:
 * - /admin/* without the admin cookie → admin sign-in; non-allowlisted IPs → 404.
 * - /account/* (private pages) without the customer cookie → customer sign-in.
 * - Admin pages are never indexed or cached by shared caches.
 *
 * It only checks that a cookie EXISTS. The real session, 2FA and role checks
 * run on the server in every admin/account page, server action and API route
 * (lib/auth/guards.ts) — a forged cookie gets no further than this.
 */

const PROD = process.env.NODE_ENV === "production";
const ADMIN_COOKIE = PROD ? "__Host-op_admin" : "op_admin";
const CUSTOMER_COOKIE = PROD ? "__Host-op_session" : "op_session";

const ADMIN_PUBLIC = ["/admin/login", "/admin/invite"];
const ADMIN_PENDING = ["/admin/verify"];
const ACCOUNT_PUBLIC = [
  "/account/login",
  "/account/verify",
  "/account/register",
  "/account/forgot-password",
  "/account/reset-password",
];

function ipOf(req: NextRequest) {
  return (
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (ADMIN_IP_ALLOWLIST.length && !ADMIN_IP_ALLOWLIST.includes(ipOf(req))) {
      return new NextResponse("Not found", { status: 404 });
    }
    const isPublic = ADMIN_PUBLIC.includes(pathname) || ADMIN_PENDING.includes(pathname);
    if (!isPublic && !req.cookies.has(ADMIN_COOKIE)) {
      return NextResponse.redirect(new URL("/admin/login", req.url));
    }
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    res.headers.set("Cache-Control", "private, no-store");
    return res;
  }

  if (pathname === "/account" || pathname.startsWith("/account/")) {
    if (!ACCOUNT_PUBLIC.includes(pathname) && !req.cookies.has(CUSTOMER_COOKIE)) {
      const url = new URL("/account/login", req.url);
      url.searchParams.set("next", pathname + search);
      return NextResponse.redirect(url);
    }
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex");
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/account", "/account/:path*"],
};
