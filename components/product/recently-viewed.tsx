"use client";

import { useEffect, useState } from "react";
import { SectionHeading } from "@/components/home/section-heading";
import { ProductCarousel } from "@/components/home/product-carousel";
import { recordView, useRecentlyViewed } from "@/lib/store/recently-viewed";
import type { CardProduct } from "@/lib/catalog/types";

/** Remembers this product (in this browser only) and shows the others viewed before it. */
export function RecentlyViewed({ current }: { current: string }) {
  const slugs = useRecentlyViewed().filter((s) => s !== current);
  const key = slugs.join(",");
  const [cards, setCards] = useState<CardProduct[]>([]);

  useEffect(() => {
    recordView(current);
  }, [current]);

  useEffect(() => {
    if (!key) return;
    const ctrl = new AbortController();
    const qs = new URLSearchParams();
    for (const s of key.split(",")) qs.append("slug", s);
    fetch(`/api/catalog/cards?${qs}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? (r.json() as Promise<{ products: CardProduct[] }>) : { products: [] }))
      .then((d) => setCards(d.products))
      .catch(() => {});
    return () => ctrl.abort();
  }, [key]);

  const shown = key ? cards.filter((c) => slugs.includes(c.slug)) : [];
  if (!shown.length) return null;
  return (
    <section aria-labelledby="recently-viewed" className="border-t border-line">
      <div className="container-lux py-16 sm:py-24">
        <SectionHeading id="recently-viewed" eyebrow="Your edit" title="Recently viewed" />
        <ProductCarousel products={shown} label="Recently viewed" />
      </div>
    </section>
  );
}
