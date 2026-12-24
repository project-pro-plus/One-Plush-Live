import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · ONE PLUSH Admin" },
  robots: { index: false, follow: false },
};

/** /admin is a separate area: no storefront header, footer or bag. */
export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return <div className="min-h-svh bg-cream text-ink">{children}</div>;
}
