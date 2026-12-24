import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { cn } from "cn";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { Listing, ListingHeader } from "@/components/catalog/listing";
import { MediaImage } from "@/components/media/media-image";
import { allCategoryPaths, getCategory } from "@/lib/catalog/queries";

/** Every category is prerendered (the shell); its product grid streams per filter. */
export async function generateStaticParams() {
  const paths = await allCategoryPaths();
  // Cache Components needs at least one param to validate the route at build time.
  return (paths.length ? paths : ["skincare"]).map((p) => ({ path: p.split("/") }));
}

export async function generateMetadata({ params }: PageProps<"/c/[...path]">): Promise<Metadata> {
  const { path } = await params;
  const cat = await getCategory(path.join("/"));
  if (!cat) return { title: "Category not found", robots: { index: false } };
  const parent = cat.crumbs.length > 1 ? cat.crumbs[cat.crumbs.length - 2].name : null;
  const title = parent ? `${cat.node.name} · ${parent}` : cat.node.name;
  const description =
    cat.node.description ??
    `Shop authentic ${cat.node.name.toLowerCase()}${parent ? ` (${parent.toLowerCase()})` : ""} from the world’s most-loved beauty brands — delivered across Sri Lanka.`;
  return {
    title,
    description,
    // Filtered views (?brand=…) point search engines at the clean category URL.
    alternates: { canonical: `/c/${cat.node.path}` },
    openGraph: { title, description, url: `/c/${cat.node.path}` },
  };
}

async function CategoryHeader({ params }: Pick<PageProps<"/c/[...path]">, "params">) {
  const { path } = await params;
  const cat = await getCategory(path.join("/"));
  if (!cat) notFound();
  const { node, crumbs } = cat;
  // Sub-categories, or siblings when this is a leaf (quick lateral navigation).
  const parentPath = crumbs.length > 1 ? crumbs[crumbs.length - 2].href.slice(3) : null;
  const parent = parentPath ? await getCategory(parentPath) : null;
  const chips = node.children.length ? node.children : (parent?.node.children ?? []);

  return (
    <>
      <Breadcrumbs items={crumbs} />
      {node.banner && (
        <div className="relative mt-6 aspect-[21/9] overflow-hidden bg-sand">
          <MediaImage asset={node.banner} sizes="(max-width: 1440px) 100vw, 1440px" fill lcp className="object-cover" />
        </div>
      )}
      <ListingHeader eyebrow={parent ? parent.node.name : "Shop"} title={node.name} description={node.description}>
        {chips.length > 0 && (
          <ul
            className="mt-6 flex flex-wrap gap-2"
            aria-label={`${node.children.length ? node.name : parent?.node.name} categories`}
          >
            {chips
              .filter((c) => c.productCount > 0 || c.path === node.path)
              .map((c) => (
                <li key={c.path}>
                  <Link
                    href={`/c/${c.path}`}
                    aria-current={c.path === node.path ? "page" : undefined}
                    className={cn(
                      "inline-flex min-h-10 items-center border px-4 text-sm transition-colors",
                      c.path === node.path ? "border-ink bg-ink text-cream" : "border-line hover:border-ink",
                    )}
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
          </ul>
        )}
      </ListingHeader>
    </>
  );
}

export default function CategoryPage({ params, searchParams }: PageProps<"/c/[...path]">) {
  const cat = params.then(({ path }) => getCategory(path.join("/")));
  const scope = cat.then((c) => (c ? { categoryPath: c.node.path } : null));
  return (
    <div className="container-lux pt-6 pb-24">
      <Suspense fallback={<div className="h-40" />}>
        <CategoryHeader params={params} />
      </Suspense>
      <Listing scope={scope} searchParams={searchParams} lcpFirst={cat.then((c) => !c?.node.banner)} />
    </div>
  );
}
