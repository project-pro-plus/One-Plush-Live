import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { Listing, ListingHeader } from "@/components/catalog/listing";
import { getCategoryTree } from "@/lib/catalog/queries";

const description =
  "Every product at ONE PLUSH in one place — authentic skincare, makeup, fragrance, hair and body care, delivered across Sri Lanka.";

export const metadata: Metadata = {
  title: "Shop All",
  description,
  // Filtered views (?brand=…) point search engines at the clean URL.
  alternates: { canonical: "/shop" },
  openGraph: { title: "Shop All", description, url: "/shop" },
};

/** The whole catalogue: every active product, with filters, sorting and pages. */
export default async function ShopPage({ searchParams }: PageProps<"/shop">) {
  const categories = (await getCategoryTree()).filter((c) => c.productCount > 0);
  return (
    <div className="container-lux pt-6 pb-24">
      <Breadcrumbs items={[{ name: "Shop All", href: "/shop" }]} />
      <ListingHeader
        eyebrow="The collection"
        title={
          <>
            Shop <em>all</em>
          </>
        }
        description={description}
      >
        {categories.length > 0 && (
          <ul className="mt-6 flex flex-wrap gap-2" aria-label="Categories">
            {categories.map((c) => (
              <li key={c.path}>
                <Link
                  href={`/c/${c.path}`}
                  className="inline-flex min-h-10 items-center border border-line px-4 text-sm transition-colors hover:border-ink"
                >
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </ListingHeader>
      <Listing scope={{}} searchParams={searchParams} />
    </div>
  );
}
