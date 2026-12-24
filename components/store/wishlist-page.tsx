"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { ProductCard } from "@/components/store/product-card";
import { Button } from "@/components/ui/button";
import type { CardProduct } from "@/lib/catalog/types";
import { useWishlist } from "@/lib/store/wishlist";

/** /api/catalog/cards answers up to 12 products per request. */
async function loadCards(slugs: string[]): Promise<CardProduct[]> {
  const groups = Array.from({ length: Math.ceil(slugs.length / 12) }, (_, i) => slugs.slice(i * 12, i * 12 + 12));
  const answers = await Promise.all(
    groups.map((g) =>
      fetch(`/api/catalog/cards?${new URLSearchParams(g.map((s) => ["slug", s]))}`)
        .then((r) => (r.ok ? (r.json() as Promise<{ products: CardProduct[] }>) : { products: [] }))
        .catch(() => ({ products: [] })),
    ),
  );
  return answers.flatMap((a) => a.products);
}

export function WishlistPage() {
  const slugs = useWishlist();
  const [cards, setCards] = useState<Map<string, CardProduct> | null>(null);
  // Only fetch products we don't have yet, so un-hearting one doesn't reload the page.
  const missing = slugs.filter((s) => !cards?.has(s)).join(",");

  useEffect(() => {
    if (!missing) return;
    let cancelled = false;
    void loadCards(missing.split(",")).then((found) => {
      if (!cancelled) setCards((prev) => new Map([...(prev ?? []), ...found.map((c) => [c.slug, c] as const)]));
    });
    return () => {
      cancelled = true;
    };
  }, [missing]);

  if (!slugs.length) {
    return (
      <div className="flex flex-col items-center gap-5 border-y border-line py-20 text-center">
        <Heart className="size-10 stroke-[1] text-taupe" aria-hidden="true" />
        <p className="font-serif text-3xl font-light">Nothing saved yet</p>
        <p className="max-w-sm text-sm text-taupe-strong">Tap the heart on any product to keep it here.</p>
        <Button asChild>
          <Link href="/new-in">See what’s new</Link>
        </Button>
      </div>
    );
  }
  const shown = slugs.flatMap((s) => cards?.get(s) ?? []);
  if (!shown.length)
    return (
      <p className="py-20 text-center text-sm text-taupe-strong" role="status">
        {cards ? "The products you saved are no longer available." : "Loading your wishlist…"}
      </p>
    );
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 xl:grid-cols-4">
      {shown.map((c) => (
        <li key={c.slug} className="flex">
          <ProductCard product={c} className="w-full" />
        </li>
      ))}
    </ul>
  );
}
