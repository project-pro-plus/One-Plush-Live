"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ProductCard } from "@/components/store/product-card";
import type { CardProduct } from "@/lib/catalog/types";

/**
 * Horizontal product rail: native scroll-snap (swipe on touch), arrow buttons
 * on pointer devices. Card widths: 2 per view on mobile, 3 tablet, 4 desktop.
 */
export function ProductCarousel({ products, label }: { products: CardProduct[]; label: string }) {
  const ref = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
  }, []);

  useEffect(() => {
    update();
    const el = ref.current;
    el?.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [update]);

  const scroll = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: "smooth" });
  };

  const arrow =
    "grid size-11 place-items-center border border-ink/20 bg-cream transition-colors hover:border-ink disabled:opacity-30 disabled:hover:border-ink/20";

  return (
    <div className="relative">
      <ul
        ref={ref}
        aria-label={label}
        className="scroll-row -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:scroll-px-8 sm:gap-6 sm:px-8 lg:mx-0 lg:scroll-px-0 lg:px-0"
      >
        {products.map((p) => (
          <li
            key={p.slug}
            className="w-[calc((100%-1rem)/2.15)] shrink-0 snap-start sm:w-[calc((100%-3rem)/3)] lg:w-[calc((100%-4.5rem)/4)]"
          >
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
      <div className="mt-8 hidden justify-end gap-2 [@media(hover:hover)]:flex">
        <button
          type="button"
          className={arrow}
          onClick={() => scroll(-1)}
          disabled={edges.start}
          aria-label={`Scroll ${label} left`}
        >
          <ChevronLeft className="size-4 stroke-[1.4]" />
        </button>
        <button
          type="button"
          className={arrow}
          onClick={() => scroll(1)}
          disabled={edges.end}
          aria-label={`Scroll ${label} right`}
        >
          <ChevronRight className="size-4 stroke-[1.4]" />
        </button>
      </div>
    </div>
  );
}
