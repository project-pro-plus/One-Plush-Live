import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { Listing, ListingHeader } from "@/components/catalog/listing";
import { Button } from "@/components/ui/button";
import { normalizeQuery } from "@/lib/catalog/search";
import { whatsappLink } from "@/lib/config/site";

export const metadata: Metadata = {
  title: "Search",
  // Result pages are endless combinations of the same products — keep them out of search engines.
  robots: { index: false, follow: true },
};

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  const q = searchParams.then((sp) => normalizeQuery(Array.isArray(sp.q) ? sp.q[0] : sp.q));
  return (
    <div className="container-lux pt-6 pb-24">
      <Breadcrumbs items={[{ name: "Search", href: "/search" }]} />
      <Suspense fallback={<ListingHeader eyebrow="Search" title="Searching…" />}>
        <SearchHeader q={q} />
      </Suspense>
      <Listing
        scope={q.then((v) => (v.length >= 2 ? { q: v } : null))}
        searchParams={searchParams}
        empty={
          <div className="py-16 text-center">
            <p className="font-serif text-3xl font-light">We couldn’t find a match.</p>
            <p className="mx-auto mt-3 max-w-md text-sm text-taupe-strong">
              Check the spelling, try a shorter word, or ask us — we can often source products that aren’t listed.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button asChild>
                <a href={whatsappLink("Hello ONE PLUSH! I’m looking for…")} target="_blank" rel="noopener noreferrer">
                  Ask on WhatsApp
                </a>
              </Button>
              <Button asChild variant="outline">
                <Link href="/best-sellers">Shop best sellers</Link>
              </Button>
            </div>
          </div>
        }
      />
    </div>
  );
}

async function SearchHeader({ q: qIn }: { q: Promise<string> }) {
  const q = await qIn;
  return (
    <ListingHeader
      eyebrow="Search"
      title={q.length >= 2 ? <>Results for “{q}”</> : "What are you looking for?"}
      description={
        q.length >= 2 ? null : "Use the search at the top of the page to find products, brands and categories."
      }
    />
  );
}
