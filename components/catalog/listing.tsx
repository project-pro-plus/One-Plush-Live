import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ProductCard } from "@/components/store/product-card";
import { ActiveFilters, FilterPanel } from "@/components/catalog/filter-panel";
import { ListingProvider, PendingArea } from "@/components/catalog/listing-state";
import { ListingToolbar } from "@/components/catalog/toolbar";
import { Pagination } from "@/components/catalog/pagination";
import { ClearFiltersButton } from "@/components/catalog/clear-filters";
import { Button } from "@/components/ui/button";
import { activeCount, parseFilters, type Scope } from "@/lib/catalog/filters";
import { getFilterAttributes, getListing } from "@/lib/catalog/queries";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Product grid with filters, sort, view toggle and pagination. Reads the URL
 * (request-time data), so it always streams in behind its own Suspense boundary
 * while the page heading above it is part of the prerendered shell.
 */
export function Listing({
  scope,
  searchParams,
  lcpFirst = true,
  empty,
}: {
  scope: Scope | Promise<Scope | null>;
  searchParams: SearchParams;
  /** Preload the first card's photo (only when the page has no banner image — one LCP image per page). */
  lcpFirst?: boolean | Promise<boolean>;
  empty?: ReactNode;
}) {
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <ListingResults scope={scope} searchParams={searchParams} lcpFirst={lcpFirst} empty={empty} />
    </Suspense>
  );
}

async function ListingResults({
  scope: scopeIn,
  searchParams,
  lcpFirst,
  empty,
}: {
  scope: Scope | Promise<Scope | null>;
  searchParams: SearchParams;
  lcpFirst: boolean | Promise<boolean>;
  empty?: ReactNode;
}) {
  const [scope, sp, lcp] = await Promise.all([scopeIn, searchParams, lcpFirst]);
  if (!scope) return null;
  const filters = parseFilters(sp, { hasQuery: !!scope.q, attrKeys: (await getFilterAttributes()).map((a) => a.key) });
  const result = await getListing(scope, filters);
  const filtered = activeCount(filters) > 0;

  return (
    <ListingProvider filters={filters} q={scope.q}>
      <div className="mt-8 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12">
        <aside className="hidden lg:block" aria-label="Filters">
          <div className="pb-8">
            <FilterPanel result={result} idPrefix="d" />
          </div>
        </aside>
        <div className="min-w-0">
          <ListingToolbar result={result} />
          <div className="mt-4">
            <ActiveFilters result={result} />
          </div>
          <PendingArea className="mt-8">
            {result.total === 0 ? (
              filtered ? (
                <div className="py-16 text-center">
                  <p className="font-serif text-3xl font-light">No products match these filters.</p>
                  <p className="mt-3 text-sm text-taupe-strong">Try removing a filter or two.</p>
                  <div className="mt-6">
                    <ClearFiltersButton />
                  </div>
                </div>
              ) : (
                (empty ?? <EmptyScope />)
              )
            ) : filters.view === "list" ? (
              <ul className="divide-y divide-line border-y border-line">
                {result.products.map((p, i) => (
                  <li key={p.id} className="py-5">
                    <ProductCard product={p} layout="list" lcp={lcp && i === 0 && filters.page === 1} />
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 2xl:grid-cols-4">
                {result.products.map((p, i) => (
                  <li key={p.id}>
                    <ProductCard product={p} lcp={lcp && i === 0 && filters.page === 1} />
                  </li>
                ))}
              </ul>
            )}
          </PendingArea>
          <Pagination page={result.page} pages={result.pages} />
        </div>
      </div>
    </ListingProvider>
  );
}

function EmptyScope() {
  return (
    <div className="py-16 text-center">
      <p className="font-serif text-3xl font-light">Nothing here just yet.</p>
      <p className="mt-3 text-sm text-taupe-strong">New arrivals land every week — in the meantime:</p>
      <Button asChild variant="outline" className="mt-6">
        <Link href="/best-sellers">Shop best sellers</Link>
      </Button>
    </div>
  );
}

export function ListingSkeleton() {
  return (
    <div className="mt-8 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12" aria-busy="true">
      <span className="sr-only">Loading products…</span>
      <div className="hidden space-y-4 lg:block" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="h-10 animate-pulse bg-sand/70" />
        ))}
      </div>
      <div aria-hidden="true">
        <div className="h-11 border-b border-line" />
        <ul className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <li key={i}>
              <div className="aspect-[4/5] animate-pulse bg-sand/70" />
              <div className="mt-4 h-3 w-1/3 bg-sand/70" />
              <div className="mt-2 h-4 w-3/4 bg-sand/70" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Page heading used by every listing page. */
export function ListingHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: string | null;
  children?: ReactNode;
}) {
  return (
    <header className="mt-6 max-w-3xl">
      {eyebrow && <p className="eyebrow text-taupe-strong">{eyebrow}</p>}
      <h1 className="display mt-3 text-4xl sm:text-5xl lg:text-6xl">{title}</h1>
      {description && <p className="mt-4 text-sm leading-relaxed text-taupe-strong sm:text-base">{description}</p>}
      {children}
    </header>
  );
}
