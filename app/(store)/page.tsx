import type { Metadata } from "next";
import { Fragment } from "react";
import { mediaSrc } from "@/lib/media/url";
import { BrandMarquee } from "@/components/home/brand-marquee";
import { CategoryTiles } from "@/components/home/category-tiles";
import { Hero, type HeroSlide } from "@/components/home/hero";
import { HomeLoader } from "@/components/home/home-loader";
import { ProductCarousel } from "@/components/home/product-carousel";
import { PromoCountdown } from "@/components/home/promo-countdown";
import { SectionHeading } from "@/components/home/section-heading";
import { BrandGrid, DeliveryModes, NewsletterSection, RitualEdit, TrustPoints } from "@/components/home/sections";
import { whatsappLink } from "@/lib/config/site";
import { PromoBanners } from "@/components/home/promo-banners";
import { RichTitle } from "@/components/content/rich-title";
import { getBanners, getStoreContent } from "@/lib/content/site";
import type { HomeSectionKey } from "@/lib/content/schemas";
import { getFlashSale } from "@/lib/promotions/public";
import { shopCategories } from "@/lib/demo/catalog";
import { getBrands, getProductRail } from "@/lib/catalog/queries";
import { JsonLd, storeLd } from "@/lib/seo/json-ld";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/**
 * Home page. Products and brands come from the catalogue; slides, banners and the
 * order of sections from Admin → Content (all cached and refreshed on save).
 * Without hero slides in the admin, the built-in designs below are shown.
 */
export default async function HomePage() {
  const [bestSellers, newArrivals, brands, content, heroBanners, promoBanners, flash] = await Promise.all([
    getProductRail("best", 10),
    getProductRail("new", 10),
    getBrands(),
    getStoreContent(),
    getBanners("hero"),
    getBanners("home_promo"),
    getFlashSale(),
  ]);
  const settings = content.settings;

  const builtIn: HeroSlide[] = [
    {
      id: "tagline",
      eyebrow: "Authentic imported beauty",
      // The first word after "Nature’s" gets the italic accent unless the admin marked one with *asterisks*.
      title: (
        <RichTitle
          text={
            settings.tagline.includes("*")
              ? settings.tagline
              : settings.tagline.replace("Nature’s Finest", "Nature’s *Finest*")
          }
        />
      ),
      body: "Authentic skincare, makeup and fragrance from the world’s most-loved houses — chosen by hand, delivered across Sri Lanka.",
      ctas: [
        { label: "Shop Best Sellers", href: "/best-sellers" },
        { label: "Explore Brands", href: "/brands" },
      ],
      art: {
        background: "radial-gradient(80% 70% at 72% 45%, #4a3b30 0%, #2b2522 45%, #14110f 100%)",
        products: [
          { shape: "perfume", tint: "#e2c08d", cap: "#1a1715", bg: "" },
          { shape: "dropper", tint: "#c98f7c", cap: "#efe6dc", bg: "" },
          { shape: "jar", tint: "#efe3d3", cap: "#c9a96e", bg: "" },
        ],
      },
    },
    {
      id: "festive",
      eyebrow: "The Festive Edit",
      title: (
        <>
          Gifts, <em>wrapped</em> in intention.
        </>
      ),
      body: "Fragrance, lip sets and treasured minis — gift-wrapped by hand with a personal note, on request at checkout.",
      ctas: [
        { label: "Shop Gifts & Sets", href: "/c/gifts-sets" },
        { label: "View Offers", href: "/offers" },
      ],
      art: {
        background: "radial-gradient(80% 70% at 70% 45%, #5a3a3a 0%, #2e1f20 50%, #140d0e 100%)",
        products: [
          { shape: "lipstick", tint: "#b4545a", cap: "#c9a96e", bg: "" },
          { shape: "perfume", tint: "#e7b9a8", cap: "#c9a96e", bg: "" },
          { shape: "compact", tint: "#e9c9a8", cap: "#c9a96e", bg: "" },
        ],
      },
    },
    {
      id: "preorder",
      eyebrow: "Pre-Order",
      title: (
        <>
          The world’s newest launches, <em>sourced</em> for you.
        </>
      ),
      body: `Reserve the latest releases before they arrive. Imported to order and delivered in around ${settings.preOrderEtaWorkingDays} working days.`,
      ctas: [
        { label: "Shop Pre-Order", href: "/pre-order" },
        { label: "How It Works", href: "/pre-orders" },
      ],
      art: {
        background: "radial-gradient(80% 70% at 70% 45%, #3b4038 0%, #22251f 50%, #0f110e 100%)",
        products: [
          { shape: "pump", tint: "#cfe0d6", cap: "#1a1715", bg: "" },
          { shape: "tube", tint: "#f1d79a", cap: "#1a1715", bg: "" },
          { shape: "jar", tint: "#8fae8b", cap: "#e9efe4", bg: "" },
        ],
      },
    },
  ];

  const ART = builtIn.map((s) => s.art);
  const slides: HeroSlide[] = heroBanners.length
    ? heroBanners.map((b, i) => ({
        id: b.id,
        eyebrow: b.eyebrow,
        title: <RichTitle text={b.title || settings.tagline} />,
        body: b.body,
        ctas: b.ctas,
        media: b.imageDesktop ? { desktop: b.imageDesktop, mobile: b.imageMobile } : undefined,
        video: b.video ? { src: b.video.src, poster: b.video.poster ? mediaSrc(b.video.poster) : "" } : undefined,
        art: ART[i % ART.length],
      }))
    : builtIn;

  const sections: Record<HomeSectionKey, React.ReactNode> = {
    hero: <Hero slides={slides} />,
    brand_marquee: <BrandMarquee brands={brands} />,
    categories: <CategoryTiles categories={shopCategories} />,
    promo_banners: <PromoBanners banners={promoBanners} />,
    flash_sale: flash && (
      <PromoCountdown
        eyebrow="Flash sale · Limited time"
        title={<RichTitle text={flash.title} />}
        body={flash.subtitle}
        endsAt={flash.endsAt}
        cta={{ label: "Shop the sale", href: flash.href }}
      />
    ),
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
    ritual_edit: <RitualEdit />,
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
