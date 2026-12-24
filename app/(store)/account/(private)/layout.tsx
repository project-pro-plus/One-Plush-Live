import Link from "next/link";
import { Suspense } from "react";
import { logoutAction } from "@/lib/actions/auth";

const NAV = [
  { href: "/account", label: "Overview" },
  { href: "/account/orders", label: "Orders" },
  { href: "/account/profile", label: "Profile" },
  { href: "/account/addresses", label: "Addresses" },
  { href: "/account/security", label: "Sign-in & security" },
];

/** Shell for signed-in account pages. Each page checks the session itself (requireCustomerPage). */
export default function AccountLayout({ children }: LayoutProps<"/account">) {
  return (
    <div className="container-lux py-10 sm:py-16">
      <p className="eyebrow text-taupe-strong">My account</p>
      <div className="mt-6 grid gap-10 lg:grid-cols-[14rem_1fr]">
        <nav
          aria-label="Account"
          className="flex gap-2 overflow-x-auto border-b border-line pb-3 lg:flex-col lg:border-0 lg:pb-0"
        >
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="shrink-0 py-2 text-sm text-ink hover:text-champagne-deep lg:border-b lg:border-line lg:py-3"
            >
              {n.label}
            </Link>
          ))}
          <form action={logoutAction} className="shrink-0 lg:pt-3">
            <button type="submit" className="py-2 text-sm text-taupe-strong underline-offset-4 hover:underline">
              Sign out
            </button>
          </form>
        </nav>
        <div className="min-w-0">
          <Suspense fallback={<p className="text-sm text-taupe-strong">Loading your account…</p>}>{children}</Suspense>
        </div>
      </div>
    </div>
  );
}
