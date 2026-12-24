"use client";

import { useState } from "react";
import { LayoutGrid, List, SlidersHorizontal } from "lucide-react";
import { cn } from "cn";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { FilterPanel } from "@/components/catalog/filter-panel";
import { useListing } from "@/components/catalog/listing-state";
import { SORTS, activeCount, type SortOrRelevance } from "@/lib/catalog/filters";
import type { ListingResult } from "@/lib/catalog/types";

export function ListingToolbar({ result }: { result: ListingResult }) {
  const { filters, q, update, pending } = useListing();
  const [open, setOpen] = useState(false);
  const n = activeCount(filters);
  const sorts: [SortOrRelevance, string][] = [
    ...(q ? ([["relevance", "Most relevant"]] as [SortOrRelevance, string][]) : []),
    ...(Object.entries(SORTS) as [SortOrRelevance, string][]),
  ];
  const hasFilters = result.facets.length > 0 || result.price.max > result.price.min || result.toggles.sale > 0;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line pb-4">
      {hasFilters && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-11 items-center gap-2 border border-ink px-4 text-xs tracking-[0.14em] uppercase lg:hidden"
        >
          <SlidersHorizontal className="size-4 stroke-[1.4]" aria-hidden="true" />
          Filters{n > 0 && ` (${n})`}
        </button>
      )}
      <p className="order-last w-full text-sm text-taupe-strong sm:order-none sm:w-auto" aria-live="polite">
        {pending ? "Updating…" : `${result.total} ${result.total === 1 ? "product" : "products"}`}
      </p>

      <div className="ml-auto flex items-center gap-3">
        <label
          htmlFor="sort"
          className="sr-only sm:not-sr-only sm:text-xs sm:tracking-[0.14em] sm:text-taupe-strong sm:uppercase"
        >
          Sort
        </label>
        <select
          id="sort"
          value={filters.sort}
          onChange={(e) => update({ sort: e.target.value as SortOrRelevance })}
          className="h-11 border border-line bg-white pr-8 pl-3 text-sm outline-none focus:border-ink"
        >
          {sorts.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <div className="hidden items-center border border-line sm:flex" role="group" aria-label="Layout">
          {(["grid", "list"] as const).map((v) => {
            const Icon = v === "grid" ? LayoutGrid : List;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={filters.view === v}
                aria-label={v === "grid" ? "Grid view" : "List view"}
                onClick={() => update({ view: v }, { keepPage: true })}
                className={cn(
                  "grid size-11 place-items-center transition-colors",
                  filters.view === v ? "bg-ink text-cream" : "text-taupe-strong hover:text-ink",
                )}
              >
                <Icon className="size-4 stroke-[1.4]" />
              </button>
            );
          })}
        </div>
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-[88vw] max-w-sm gap-0 bg-ivory p-0">
          <div className="border-b border-line px-5 py-5">
            <SheetTitle className="font-sans text-xs font-medium tracking-[0.16em] uppercase">Filters</SheetTitle>
            <SheetDescription className="sr-only">Refine the products shown</SheetDescription>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4">
            <FilterPanel result={result} idPrefix="m" />
          </div>
          <div className="border-t border-line p-4">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="h-12 w-full bg-ink text-xs tracking-[0.16em] text-cream uppercase"
            >
              {pending ? "Updating…" : `Show ${result.total} ${result.total === 1 ? "product" : "products"}`}
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
