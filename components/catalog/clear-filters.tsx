"use client";

import { useListing } from "@/components/catalog/listing-state";
import { NO_FILTERS } from "@/lib/catalog/filters";

export function ClearFiltersButton() {
  const { update } = useListing();
  return (
    <button
      type="button"
      onClick={() => update(NO_FILTERS)}
      className="inline-flex h-12 items-center border border-ink px-6 text-xs tracking-[0.16em] uppercase transition-colors hover:bg-ink hover:text-cream"
    >
      Clear all filters
    </button>
  );
}
