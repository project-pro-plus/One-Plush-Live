import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { ProductCarousel } from "@/components/home/product-carousel";
import { MediaImage } from "@/components/media/media-image";
import { getCardsBySlugs } from "@/lib/catalog/queries";
import { getPost, getPosts } from "@/lib/content/pages";
import { absoluteUrl, JsonLd } from "@/lib/seo/json-ld";
import { variantUrl } from "@/lib/media/url";

export async function generateStaticParams() {
  const posts = await getPosts();
  return (posts.length ? posts.slice(0, 50) : [{ slug: "the-ritual-edit" }]).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/journal/[slug]">): Promise<Metadata> {
  const p = await getPost((await params).slug);
  if (!p) return { title: "Article not found", robots: { index: false } };
  const image = p.cover
    ? variantUrl(p.cover.key, p.cover.widths.find((w) => w >= 1200) ?? p.cover.widths.at(-1)!)
    : undefined;
  return {
    title: p.title,
    description: p.description,
    alternates: { canonical: `/journal/${p.slug}` },
    robots: p.noindex ? { index: false } : undefined,
    openGraph: {
      type: "article",
      title: p.title,
      description: p.description,
      url: `/journal/${p.slug}`,
      publishedTime: p.publishedAt,
      images: image ? [image] : undefined,
    },
  };
}

export default function PostPage({ params }: PageProps<"/journal/[slug]">) {
  return (
    <Suspense fallback={<div className="container-lux min-h-[70vh]" aria-busy="true" />}>
      <PostPageBody params={params} />
    </Suspense>
  );
}

async function PostPageBody({ params }: Pick<PageProps<"/journal/[slug]">, "params">) {
  const p = await getPost((await params).slug);
  if (!p) notFound();
  const products = await getCardsBySlugs(p.products);
  return (
    <article className="pt-6 pb-24">
      <div className="container-lux">
        <Breadcrumbs
          items={[
            { name: "Journal", href: "/journal" },
            { name: p.title, href: `/journal/${p.slug}` },
          ]}
        />
        <header className="mx-auto mt-10 max-w-3xl text-center">
          <p className="eyebrow text-taupe-strong">
            {new Intl.DateTimeFormat("en-LK", { dateStyle: "long", timeZone: "Asia/Colombo" }).format(
              new Date(p.publishedAt),
            )}
          </p>
          <h1 className="mt-4 font-serif text-[clamp(2.25rem,5vw,3.75rem)] leading-[1.05] font-light">{p.title}</h1>
          {p.excerpt && <p className="mt-5 text-lg text-taupe-strong">{p.excerpt}</p>}
        </header>
        {p.cover && (
          <div className="relative mx-auto mt-12 aspect-[3/2] max-w-5xl overflow-hidden bg-sand">
            <MediaImage asset={p.cover} fill lcp sizes="(max-width: 1100px) 100vw, 1024px" className="object-cover" />
          </div>
        )}
        <div className="prose-lux mx-auto mt-12 max-w-2xl" dangerouslySetInnerHTML={{ __html: p.body }} />
      </div>
      {products.length > 0 && (
        <section aria-labelledby="shop-the-edit" className="container-lux mt-20 border-t border-line pt-16">
          <h2 id="shop-the-edit" className="mb-8 font-serif text-3xl font-light">
            Shop the <em className="text-brand-accent-text">edit</em>
          </h2>
          <ProductCarousel products={products} label="Products in this article" />
        </section>
      )}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: p.title,
          description: p.description,
          datePublished: p.publishedAt,
          mainEntityOfPage: absoluteUrl(`/journal/${p.slug}`),
          publisher: { "@type": "Organization", name: "ONE PLUSH" },
          ...(p.cover ? { image: variantUrl(p.cover.key, p.cover.widths.at(-1)!) } : {}),
        }}
      />
    </article>
  );
}
