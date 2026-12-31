import type { Metadata } from "next";
import { Fragment } from "react";
import { mediaSrc } from "@/lib/media/url";
import { BrandMarquee } from "@/components/home/brand-marquee";
import { CategoryTiles, type CategoryTile } from "@/components/home/category-tiles";
import { Hero, type HeroContent } from "@/components/home/hero";
import { HomeLoader } from "@/components/home/home-loader";
import { ProductCarousel } from "@/components/home/product-carousel";
import { PromoCountdown } from "@/components/home/promo-countdown";
import { SectionHeading } from "@/components/home/section-heading";
import { AboutTeaser, BrandGrid, DeliveryModes, NewsletterSection, TrustPoints } from "@/components/home/sections";
import { whatsappLink } from "@/lib/config/site";
import { PromoBanners } from "@/components/home/promo-banners";
import { RichTitle } from "@/components/content/rich-title";
import { heroButtons } from "@/lib/content/hero";
import { getBanners, getStoreContent } from "@/lib/content/site";
import type { HomeSectionKey } from "@/lib/content/schemas";
import { getFlashSales } from "@/lib/promotions/public";
import { shopCategories } from "@/lib/demo/catalog";
import { getBrands, getCategoryTree, getProductRail } from "@/lib/catalog/queries";
import { JsonLd, storeLd } from "@/lib/seo/json-ld";

/** Shown until the hero has a video or an image of its own. New file = new name (cached for a year). */
const HERO_VIDEO = { src: "/video/hero-v1.mp4", poster: "/video/hero-v1.webp" };

export const metadata: Metadata = { alternates: { canonical: "/" } };

/**
 * Home page. Products and brands come from the catalogue; slides, banners and the
 * order of sections from Admin → Content (all cached and refreshed on save).
 * Without a hero saved in the admin, the built-in text below is shown.
 */
export default async function HomePage() {
  const [bestSellers, newArrivals, allBrands, content, heroBanners, promoBanners, flash] = await Promise.all([
    getProductRail("best", 10),
    getProductRail("new", 10),
    getBrands(),
    getStoreContent(),
    getBanners("hero"),
    getBanners("home_promo"),
    getFlashSales(),
  ]);
  const settings = content.settings;

  // The brand slider and grid: featured brands in the admin's order (all of them if none is featured).
  const featured = allBrands.filter((b) => b.featured).sort((a, b) => a.position - b.position);
  const brands = featured.length ? featured : allBrands;

  // Main categories only (never sub-categories), in the admin's order, once they have a photo.
  const withPhoto = (await getCategoryTree()).filter((c) => c.image);
  const tiles: CategoryTile[] = withPhoto.length
    ? withPhoto.map((c) => ({ name: c.name, href: `/c/${c.path}`, image: c.image }))
    : shopCategories;

  const first = heroBanners[0];
  // The first word after "Nature’s" gets the italic accent unless the admin marked one with *asterisks*.
  const tagline = settings.tagline.includes("*")
    ? settings.tagline
    : settings.tagline.replace("Nature’s Finest", "Nature’s *Finest*");
  const hero: HeroContent = first
    ? {
        eyebrow: first.eyebrow,
        title: <RichTitle text={first.title || settings.tagline} />,
        body: first.body,
        buttons: heroButtons(heroBanners),
        video: first.video
          ? { src: first.video.src, poster: first.video.poster ? mediaSrc(first.video.poster) : undefined }
          : first.imageDesktop
            ? undefined
            : HERO_VIDEO,
        media: first.imageDesktop ? { desktop: first.imageDesktop, mobile: first.imageMobile } : undefined,
      }
    : {
        eyebrow: "Authentic imported beauty",
        title: <RichTitle text={tagline} />,
        body: "Authentic skincare, makeup and fragrance from the world’s most-loved houses — chosen by hand, delivered across Sri Lanka.",
        video: HERO_VIDEO,
        buttons: [
          { label: "View collection", href: "/shop" },
          { label: "New arrivals", href: "/new-in" },
          { label: "Top collection", href: "/best-sellers" },
        ],
      };

  const sections: Record<HomeSectionKey, React.ReactNode> = {
    hero: <Hero {...hero} />,
    brand_marquee: <BrandMarquee brands={brands} />,
    categories: <CategoryTiles categories={tiles} />,
    promo_banners: <PromoBanners banners={promoBanners} />,
    flash_sale: flash.length > 0 && <PromoCountdown eyebrow="Flash sale · Limited time" sales={flash} />,
    best_sellers: (
      <section aria-labelledby="best-sellers" className="container-lux py-20 sm:py-28">
        <SectionHeading
          id="best-sellers"
          eyebrow="Best sellers"
          title={
            <>
              The formulas <em>clients</em> reorder.
            </>
          }
          link={{ label: "Shop all best sellers", href: "/best-sellers" }}
        />
        <ProductCarousel products={bestSellers} label="Best sellers" />
      </section>
    ),
    // The old "Ritual Edit" slot (kept as a key so saved section orders still work) is now About us.
    ritual_edit: (
      <AboutTeaser
        mapUrl={settings.location.mapUrl}
        address={settings.location.address}
        hours={settings.location.hours}
      />
    ),
    delivery_modes: (
      <DeliveryModes readyDays={settings.readyToDispatchDays} preOrderDays={settings.preOrderEtaWorkingDays} />
    ),
    new_arrivals: (
      <section aria-labelledby="new-arrivals" className="border-t border-line">
        <div className="container-lux py-20 sm:py-28">
          <SectionHeading
            id="new-arrivals"
            eyebrow="New arrivals"
            title={
              <>
                Just <em>landed</em>.
              </>
            }
            link={{ label: "Shop all new in", href: "/new-in" }}
          />
          <ProductCarousel products={newArrivals} label="New arrivals" />
        </div>
      </section>
    ),
    trust: <TrustPoints whatsappHref={whatsappLink()} phoneDisplay={settings.phone.display} />,
    brand_grid: <BrandGrid brands={brands} />,
    newsletter: <NewsletterSection />,
  };

  return (
    <>
      <HomeLoader />
      <JsonLd data={storeLd(content.settings)} />
      {content.home
        .filter((s) => s.visible)
        .map((s) => (
          <Fragment key={s.key}>{sections[s.key]}</Fragment>
        ))}
    </>
  );
}
