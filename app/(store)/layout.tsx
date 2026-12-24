import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { MiniCart } from "@/components/layout/mini-cart";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { SearchOverlay } from "@/components/layout/search-overlay";
import { StoreSync } from "@/components/layout/store-sync";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { WhatsAppButton } from "@/components/layout/whatsapp-button";
import { StorePopup } from "@/components/layout/store-popup";
import { Analytics } from "@/components/consent/analytics";
import { CookieBanner } from "@/components/consent/cookie-banner";
import { ServiceWorker } from "@/components/layout/service-worker";
import type { Metadata } from "next";
import { getBanners, getSeoDefaults, getStoreContent } from "@/lib/content/site";

/** Admin → Settings → SEO overrides the built-in title, description and share picture. */
export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoDefaults();
  return {
    ...(seo.title ? { title: { default: seo.title, template: "%s · ONE PLUSH" } } : {}),
    ...(seo.description ? { description: seo.description } : {}),
    ...(seo.ogImage
      ? {
          openGraph: { type: "website", siteName: "ONE PLUSH", locale: "en_LK", images: [seo.ogImage] },
          twitter: { card: "summary_large_image", images: [seo.ogImage.url] },
        }
      : {}),
  };
}

export default async function StoreLayout({ children }: LayoutProps<"/">) {
  const [{ settings, nav, footer }, popups] = await Promise.all([getStoreContent(), getBanners("popup")]);
  const wa = `https://wa.me/${settings.phone.whatsapp}?text=${encodeURIComponent("Hello ONE PLUSH! I’d love some help choosing a product.")}`;

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:bg-ink focus:px-4 focus:py-3 focus:text-xs focus:tracking-[0.16em] focus:text-cream focus:uppercase"
      >
        Skip to content
      </a>
      <AnnouncementBar messages={settings.announcements} />
      <SiteHeader nav={nav} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter settings={settings} columns={footer} />

      <MobileMenu items={nav} whatsappHref={wa} />
      <SearchOverlay />
      <StoreSync />
      <MiniCart />
      <WhatsAppButton href={wa} />
      <StorePopup banner={popups[0] ?? null} />
      <CookieBanner />
      <Analytics />
      <ServiceWorker />
    </>
  );
}
