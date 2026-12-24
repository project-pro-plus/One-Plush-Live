import type { MetadataRoute } from "next";
import { getSiteSettings } from "@/lib/config/site";

export default function robots(): MetadataRoute.Robots {
  const { url } = getSiteSettings();
  // Preview deployments must never compete with the real site.
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/account", "/order/", "/api/", "/dev/", "/verify-email"],
    },
    sitemap: new URL("/sitemap.xml", url).toString(),
  };
}
