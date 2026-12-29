import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { ListingHeader } from "@/components/catalog/listing";
import { getBrands } from "@/lib/catalog/queries";

export const metadata: Metadata = {
  title: "Brands A–Z",
  description:
    "Every beauty house we carry at ONE PLUSH — authentic, imported directly and delivered across Sri Lanka.",
  alternates: { canonical: "/brands" },
};

export default async function BrandsPage() {
  const brands = (await getBrands()).filter((b) => b.featured || b.productCount > 0);
  const groups = new Map<string, typeof brands>();
  for (const b of brands) {
    const letter = /^[a-z]/i.test(b.name) ? b.name[0].toUpperCase() : "#";
    groups.set(letter, [...(groups.get(letter) ?? []), b]);
  }
  const letters = [...groups.keys()].sort();

  return (
    <div className="container-lux pt-6 pb-24">
      <Breadcrumbs items={[{ name: "Brands", href: "/brands" }]} />
      <ListingHeader
        eyebrow={`${brands.length} houses`}
        title={
          <>
            Brands <em>A–Z</em>
          </>
        }
        description="100% authentic beauty, imported directly from the brands."
      />

      {letters.length > 1 && (
        <nav aria-label="Jump to letter" className="mt-10 flex flex-wrap gap-1 border-y border-line py-3">
          {letters.map((l) => (
            <a key={l} href={`#letter-${l}`} className="grid size-10 place-items-center text-sm hover:bg-sand">
              {l}
            </a>
          ))}
        </nav>
      )}

      {brands.length === 0 ? (
        <p className="mt-16 text-taupe-strong">Brands will appear here once products are published.</p>
      ) : (
        <div className="mt-10 space-y-12">
          {letters.map((l) => (
            <section key={l} id={`letter-${l}`} aria-labelledby={`h-${l}`} className="scroll-mt-28">
              <h2 id={`h-${l}`} className="font-serif text-3xl font-light text-brand-accent-text">
                {l}
              </h2>
              <ul className="mt-4 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
                {groups.get(l)!.map((b) => (
                  <li key={b.slug} className="border-b border-line">
                    <Link
                      href={`/brands/${b.slug}`}
                      className="group flex min-h-14 items-center justify-between gap-4 py-3"
                    >
                      <span>
                        <span className="font-serif text-xl font-light group-hover:text-brand-accent-text">
                          {b.name}
                        </span>
                        {b.origin && <span className="ml-3 text-xs text-taupe-strong">{b.origin}</span>}
                      </span>
                      <span className="text-xs text-taupe-strong tabular-nums">{b.productCount || "Coming soon"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
