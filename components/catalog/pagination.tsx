"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";
import { useListing } from "@/components/catalog/listing-state";

/** Numbered pagination (crawlable links; scrolls back to the top of the grid). */
export function Pagination({ page, pages }: { page: number; pages: number }) {
  const { hrefFor } = useListing();
  if (pages <= 1) return null;
  const nums = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  const sorted = [...nums].sort((a, b) => a - b);
  const cell = "grid size-11 place-items-center text-sm transition-colors";
  return (
    <nav aria-label="Pagination" className="mt-14 flex items-center justify-center gap-1">
      {page > 1 ? (
        <Link href={hrefFor({ page: page - 1 })} className={cn(cell, "hover:bg-sand")} aria-label="Previous page">
          <ChevronLeft className="size-4" />
        </Link>
      ) : (
        <span className={cn(cell, "text-taupe")} aria-hidden="true">
          <ChevronLeft className="size-4" />
        </span>
      )}
      {sorted.map((n, i) => (
        <span key={n} className="flex items-center gap-1">
          {i > 0 && n - sorted[i - 1] > 1 && <span className="px-1 text-taupe-strong">…</span>}
          <Link
            href={hrefFor({ page: n })}
            aria-current={n === page ? "page" : undefined}
            className={cn(cell, n === page ? "bg-ink text-cream" : "hover:bg-sand")}
          >
            {n}
          </Link>
        </span>
      ))}
      {page < pages ? (
        <Link href={hrefFor({ page: page + 1 })} className={cn(cell, "hover:bg-sand")} aria-label="Next page">
          <ChevronRight className="size-4" />
        </Link>
      ) : (
        <span className={cn(cell, "text-taupe")} aria-hidden="true">
          <ChevronRight className="size-4" />
        </span>
      )}
    </nav>
  );
}
