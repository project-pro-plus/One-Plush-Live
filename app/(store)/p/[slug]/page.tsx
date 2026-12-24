import { textOf } from "@/lib/admin/html";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { ProductCarousel } from "@/components/home/product-carousel";
import { SectionHeading } from "@/components/home/section-heading";
import { BuyBox } from "@/components/product/buy-box";
import { DeliveryEstimate } from "@/components/product/delivery-estimate";
import { ProductGallery } from "@/components/product/gallery";
import { ProductInfo } from "@/components/product/product-info";
import { RecentlyViewed } from "@/components/product/recently-viewed";
import { Reviews, Stars } from "@/components/product/reviews";
import { VariantProvider } from "@/components/product/variant-state";
import { getDeliveryZones, getProduct, getProductRail, getStaticProductSlugs } from "@/lib/catalog/queries";
import { getSiteSettings, whatsappLink } from "@/lib/config/site";
import { variantUrl } from "@/lib/media/url";
import { JsonLd, absoluteUrl } from "@/lib/seo/json-ld";
import { productLd } from "@/lib/seo/product-ld";
import type { CardProduct } from "@/lib/catalog/types";

export async function generateStaticParams() {
  const slugs = await getStaticProductSlugs();
  // Cache Components needs at least one param to validate the route at build time.
  return (slugs.length ? slugs : ["placeholder"]).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/p/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProduct(slug);
  if (!p) return { title: "Product not found", robots: { index: false } };
  const title = p.seo.title ?? `${p.title} · ${p.brandName}`;
  const description = p.seo.description ?? textOf(p.shortDescription || p.description).slice(0, 160);
  const url = `/p/${p.slug}`;
  const img = p.images[0];
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: p.seo.noindex ? { index: false } : undefined,
    openGraph: {
      title,
      description,
      url,
      ...(img ? { images: [{ url: variantUrl(img.key, img.widths[img.widths.length - 1]), alt: img.alt }] } : {}),
    },
  };
}

export default function ProductPage({ params }: PageProps<"/p/[slug]">) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductView params={params} />
    </Suspense>
  );
}

async function ProductView({ params }: Pick<PageProps<"/p/[slug]">, "params">) {
  const { slug } = await params;
  const p = await getProduct(slug);
  if (!p) notFound();

  const settings = getSiteSettings();
  const top = p.categoryPath.split("/")[0];
  const [zones, sameKind, sameBrand, sameCategory] = await Promise.all([
    getDeliveryZones(),
    getProductRail("featured", 8, { categoryPath: p.categoryPath, exclude: p.slug }),
    getProductRail("featured", 8, { brandSlug: p.brandSlug, exclude: p.slug }),
    getProductRail("featured", 24, { categoryPath: top, exclude: p.slug }),
  ]);
  // Routine: the other steps from the same department (one of each kind first).
  const seen = new Set<string>();
  const others = sameCategory.filter((c) => c.categoryPath !== p.categoryPath);
  const routine = uniqueBySlug([
    ...others.filter((c) => !seen.has(c.categoryPath) && seen.add(c.categoryPath)),
    ...others,
  ]).slice(0, 8);
  // Same kind of product first, then more from the brand.
  const similar = uniqueBySlug([...sameKind, ...sameBrand]).slice(0, 8);

  const url = absoluteUrl(`/p/${p.slug}`);
  const etaDays = p.preOrderEtaDays ?? settings.preOrderEtaWorkingDays;
  const preOrderEta = `${etaDays} working days`;

  return (
    <>
      <JsonLd data={productLd(p)} />
      <div data-no-concierge className="container-lux pt-6 pb-16 sm:pb-24">
        <Breadcrumbs items={[...p.breadcrumb, { name: p.title, href: `/p/${p.slug}` }]} />
        <VariantProvider variants={p.variants} defaultId={p.defaultVariantId}>
          <div className="mt-6 grid gap-10 lg:grid-cols-2 lg:gap-16">
            <div className="min-w-0 lg:sticky lg:top-28 lg:self-start">
              <ProductGallery title={p.title} images={p.images} videoUrl={p.videoUrl} art={p.art} />
            </div>
            <div className="min-w-0">
              <Link href={`/brands/${p.brandSlug}`} className="eyebrow link-lux text-taupe-strong">
                {p.brandName}
              </Link>
              <h1 className="display mt-3 text-3xl leading-tight sm:text-4xl lg:text-5xl">{p.title}</h1>
              {p.reviewCount > 0 && (
                <a href="#reviews" className="mt-4 inline-flex min-h-8 items-center gap-2 text-sm text-taupe-strong">
                  <Stars value={p.rating} /> {p.rating.toFixed(1)} ({p.reviewCount})
                </a>
              )}
              {p.shortDescription && <p className="mt-4 leading-relaxed text-taupe-strong">{p.shortDescription}</p>}
              <div className="mt-8">
                <BuyBox
                  slug={p.slug}
                  title={p.title}
                  brandName={p.brandName}
                  variants={p.variants}
                  availability={p.availability}
                  preOrderEta={preOrderEta}
                  readyEta={settings.readyToDispatchDays}
                  image={p.image}
                  art={p.art}
                  url={url}
                  whatsappHref={whatsappLink(`Hi ONE PLUSH, I’d like to ask about ${p.brandName} ${p.title}: ${url}`)}
                  sale={p.sale}
                />
              </div>
              <div className="mt-8">
                <DeliveryEstimate
                  zones={zones}
                  freeOverCents={settings.freeDeliveryThreshold * 100}
                  preorder={p.availability === "preorder"}
                />
              </div>
              <div className="mt-8">
                <ProductInfo product={p} preOrderEta={preOrderEta} />
              </div>
            </div>
          </div>
        </VariantProvider>
      </div>

      <Rail id="routine" eyebrow="Pairs well" title="Complete the routine" products={routine} />
      <Rail id="similar" eyebrow="More to explore" title="You may also like" products={similar} />
      <Reviews productId={p.id} slug={p.slug} rating={p.rating} count={p.reviewCount} />
      <RecentlyViewed current={p.slug} />
    </>
  );
}

function uniqueBySlug(cards: CardProduct[]) {
  return cards.filter((c, i) => cards.findIndex((x) => x.slug === c.slug) === i);
}

function Rail({
  id,
  eyebrow,
  title,
  products,
}: {
  id: string;
  eyebrow: string;
  title: string;
  products: CardProduct[];
}) {
  if (!products.length) return null;
  return (
    <section aria-labelledby={id} className="border-t border-line">
      <div className="container-lux py-16 sm:py-24">
        <SectionHeading id={id} eyebrow={eyebrow} title={title} />
        <ProductCarousel products={products} label={title} />
      </div>
    </section>
  );
}

function ProductSkeleton() {
  return (
    <div className="container-lux pt-6 pb-24" aria-busy="true">
      <span className="sr-only">Loading product…</span>
      <div className="mt-10 grid gap-10 lg:grid-cols-2 lg:gap-16" aria-hidden="true">
        <div className="aspect-[4/5] animate-pulse bg-sand/70" />
        <div className="space-y-5">
          <div className="h-3 w-24 bg-sand/70" />
          <div className="h-10 w-3/4 bg-sand/70" />
          <div className="h-6 w-40 bg-sand/70" />
          <div className="h-13 w-full bg-sand/70" />
        </div>
      </div>
    </div>
  );
}
