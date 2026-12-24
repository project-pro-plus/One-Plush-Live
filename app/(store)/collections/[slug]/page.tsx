import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { Listing, ListingHeader } from "@/components/catalog/listing";
import { MediaImage } from "@/components/media/media-image";
import { getCollection } from "@/lib/catalog/queries";

export async function generateStaticParams() {
  return [{ slug: "the-festive-edit" }];
}

export async function generateMetadata({ params }: PageProps<"/collections/[slug]">): Promise<Metadata> {
  const c = await getCollection((await params).slug);
  if (!c) return { title: "Collection not found", robots: { index: false } };
  const description = c.seo.description ?? c.description?.slice(0, 160) ?? `${c.name}: a ONE PLUSH edit.`;
  return {
    title: c.seo.title ?? c.name,
    description,
    alternates: { canonical: `/collections/${c.slug}` },
    robots: c.seo.noindex ? { index: false } : undefined,
    openGraph: { title: c.name, description, url: `/collections/${c.slug}` },
  };
}

async function Header({ params }: Pick<PageProps<"/collections/[slug]">, "params">) {
  const c = await getCollection((await params).slug);
  if (!c) notFound();
  return (
    <>
      <Breadcrumbs items={[{ name: c.name, href: `/collections/${c.slug}` }]} />
      {c.banner && (
        <div className="relative mt-6 aspect-[21/9] overflow-hidden bg-sand">
          <MediaImage asset={c.banner} sizes="(max-width: 1440px) 100vw, 1440px" fill lcp className="object-cover" />
        </div>
      )}
      <ListingHeader eyebrow="Collection" title={c.name} description={c.description} />
    </>
  );
}

export default function CollectionPage({ params, searchParams }: PageProps<"/collections/[slug]">) {
  const c = params.then(({ slug }) => getCollection(slug));
  return (
    <div className="container-lux pt-6 pb-24">
      <Suspense fallback={<div className="h-40" />}>
        <Header params={params} />
      </Suspense>
      <Listing
        scope={c.then((x) => (x ? { collectionId: x.id } : null))}
        searchParams={searchParams}
        lcpFirst={c.then((x) => !x?.banner)}
      />
    </div>
  );
}
