import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { Listing, ListingHeader } from "@/components/catalog/listing";
import { MediaImage } from "@/components/media/media-image";
import { getBrand, getBrands } from "@/lib/catalog/queries";

export async function generateStaticParams() {
  const brands = await getBrands();
  return (brands.length ? brands.map((b) => b.slug) : ["laneige"]).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/brands/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const brand = await getBrand(slug);
  if (!brand) return { title: "Brand not found", robots: { index: false } };
  const description =
    brand.description?.slice(0, 160) ??
    `Shop authentic ${brand.name}${brand.origin ? ` from ${brand.origin}` : ""} at ONE PLUSH — delivered across Sri Lanka.`;
  return {
    title: brand.name,
    description,
    alternates: { canonical: `/brands/${brand.slug}` },
    openGraph: { title: brand.name, description, url: `/brands/${brand.slug}` },
  };
}

async function BrandHeader({ params }: Pick<PageProps<"/brands/[slug]">, "params">) {
  const { slug } = await params;
  const brand = await getBrand(slug);
  if (!brand) notFound();
  return (
    <>
      <Breadcrumbs
        items={[
          { name: "Brands", href: "/brands" },
          { name: brand.name, href: `/brands/${brand.slug}` },
        ]}
      />
      {brand.banner && (
        <div className="relative mt-6 aspect-[21/9] overflow-hidden bg-sand">
          <MediaImage
            asset={brand.banner}
            sizes="(max-width: 1440px) 100vw, 1440px"
            fill
            lcp
            className="object-cover"
          />
        </div>
      )}
      <ListingHeader
        eyebrow={[brand.origin, brand.country].filter(Boolean).join(" · ") || "Brand"}
        title={brand.name}
        description={brand.description}
      />
    </>
  );
}

export default function BrandPage({ params, searchParams }: PageProps<"/brands/[slug]">) {
  const brand = params.then(({ slug }) => getBrand(slug));
  return (
    <div className="container-lux pt-6 pb-24">
      <Suspense fallback={<div className="h-40" />}>
        <BrandHeader params={params} />
      </Suspense>
      <Listing
        scope={brand.then((b) => (b ? { brandSlug: b.slug } : null))}
        searchParams={searchParams}
        lcpFirst={brand.then((b) => !b?.banner)}
      />
    </div>
  );
}
