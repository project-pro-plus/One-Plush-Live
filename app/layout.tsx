import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import { cn } from "cn";
import { DialogHost } from "@/components/ui/confirm-dialog";
import { getSiteSettings } from "@/lib/config/site";
import "./globals.css";

/* Self-hosted at build time by next/font — no layout shift, no Google request at runtime. */
const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  style: ["normal", "italic"],
  display: "swap",
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

const settings = getSiteSettings();

export const metadata: Metadata = {
  metadataBase: new URL(settings.url),
  title: {
    default: "ONE PLUSH · Luxury Beauty, Curated in Sri Lanka",
    template: "%s · ONE PLUSH",
  },
  description:
    "Authentic skincare, makeup, fragrance and haircare from the world’s most-loved beauty houses — curated in Sri Lanka and delivered island-wide.",
  applicationName: "ONE PLUSH",
  keywords: ["luxury beauty Sri Lanka", "skincare Sri Lanka", "makeup Colombo", "authentic fragrance", "ONE PLUSH"],
  openGraph: {
    type: "website",
    siteName: "ONE PLUSH",
    locale: "en_LK",
    url: "/",
  },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#faf7f2",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-LK" className={cn(cormorant.variable, manrope.variable)}>
      <body className="flex min-h-dvh flex-col">
        {children}
        <DialogHost />
      </body>
    </html>
  );
}
