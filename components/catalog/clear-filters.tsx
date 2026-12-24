"use client";

import { useListing } from "@/components/catalog/listing-state";

export function ClearFiltersButton() {
  const { update } = useListing();
  return (
    <button
      type="button"
      onClick={() =>
        update({
          cat: [],
          brand: [],
          skin: [],
          concern: [],
          finish: [],
          shade: [],
          pref: [],
          size: [],
          avail: [],
          sale: false,
          rating: null,
          min: null,
          max: null,
        })
      }
      className="inline-flex h-12 items-center border border-ink px-6 text-xs tracking-[0.16em] uppercase transition-colors hover:bg-ink hover:text-cream"
    >
      Clear all filters
    </button>
  );
}
