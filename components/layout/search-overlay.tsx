"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, History, Search, TrendingUp } from "lucide-react";
import { MediaImage } from "@/components/media/media-image";
import { ProductArt } from "@/components/store/product-art";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { formatCents } from "@/lib/format";
import { clearSearches, recordSearch, useRecentSearches } from "@/lib/store/recent-searches";
import { openOverlay, useOverlay } from "@/lib/store/ui";
import type { SearchSuggestions } from "@/lib/catalog/types";

/** Curated by the store (becomes editable in Phase 7). */
const trending = ["Lip sleeping mask", "Niacinamide", "Liquid blush", "Body cream", "Setting spray", "Sunscreen"];
const quickCategories = [
  { label: "Serums", href: "/c/skincare/serums" },
  { label: "Moisturisers", href: "/c/skincare/moisturisers" },
  { label: "Lips", href: "/c/makeup/lips" },
  { label: "Fragrance", href: "/c/fragrance" },
];

const DEBOUNCE_MS = 250;
const searchHref = (q: string) => `/search?q=${encodeURIComponent(q)}`;

export function SearchOverlay() {
  const open = useOverlay() === "search";
  return (
    <Sheet open={open} onOpenChange={(o) => openOverlay(o ? "search" : null)}>
      <SheetContent side="top" className="max-h-[100dvh] gap-0 overflow-y-auto border-none bg-ivory p-0">
        <SheetTitle className="sr-only">Search</SheetTitle>
        <SheetDescription className="sr-only">Search products, brands and categories</SheetDescription>
        {/* Mounted only while open, so every visit starts with an empty box. */}
        <SearchBody />
      </SheetContent>
    </Sheet>
  );
}

function SearchBody() {
  const router = useRouter();
  const [text, setText] = useState("");
  /** Latest answer, tagged with the query it belongs to. */
  const [answer, setAnswer] = useState<{ q: string; data: SearchSuggestions } | null>(null);
  const q = text.replace(/\s+/g, " ").trim();
  const active = q.length >= 2;

  useEffect(() => {
    if (!active) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        if (!res.ok) return;
        setAnswer({ q, data: (await res.json()) as SearchSuggestions });
      } catch {
        /* aborted or offline — pressing Enter still works */
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q, active]);

  function close() {
    openOverlay(null);
  }

  return (
    <div className="container-lux py-8 sm:py-12">
      <form
        action="/search"
        role="search"
        className="mr-8 flex items-center gap-3 border-b border-ink pb-3 sm:mr-12"
        onSubmit={(e) => {
          e.preventDefault();
          if (!q) return;
          recordSearch(q);
          close();
          router.push(searchHref(q));
        }}
      >
        <Search className="size-5 shrink-0 stroke-[1.4] text-taupe-strong" aria-hidden="true" />
        <label htmlFor="site-search" className="sr-only">
          Search ONE PLUSH
        </label>
        <input
          id="site-search"
          name="q"
          type="search"
          autoFocus
          autoComplete="off"
          enterKeyHint="search"
          maxLength={80}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search products, brands…"
          className="min-w-0 flex-1 bg-transparent font-serif text-2xl font-light text-ink outline-none placeholder:text-taupe sm:text-4xl"
        />
        <button type="submit" className="grid size-11 place-items-center" aria-label="Submit search">
          <ArrowRight className="size-5 stroke-[1.4]" />
        </button>
      </form>

      {active ? <Suggestions q={q} answer={answer} onNavigate={close} /> : <Discover onNavigate={close} />}
    </div>
  );
}

function Suggestions({
  q,
  answer,
  onNavigate,
}: {
  q: string;
  answer: { q: string; data: SearchSuggestions } | null;
  onNavigate: () => void;
}) {
  const go = () => {
    recordSearch(q);
    onNavigate();
  };
  if (!answer) {
    return (
      <p className="mt-8 text-sm text-taupe-strong" aria-live="polite">
        Searching…
      </p>
    );
  }
  const { products, brands, categories } = answer.data;
  const none = !products.length && !brands.length && !categories.length;
  const side = brands.length > 0 || categories.length > 0;

  return (
    <div className="mt-8">
      <p className="sr-only" aria-live="polite">
        {none
          ? "No suggestions"
          : `${products.length} products, ${brands.length} brands, ${categories.length} categories`}
      </p>
      {none ? (
        answer.q === q && (
          <p className="text-taupe-strong">Nothing found for “{q}”. Try a brand, a product type or a shorter word.</p>
        )
      ) : (
        <div className={side ? "grid gap-8 sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-12" : undefined}>
          {side && (
            <div className="flex flex-col gap-6">
              {brands.length > 0 && (
                <SuggestLinks
                  title="Brands"
                  items={brands.map((b) => ({ href: `/brands/${b.slug}`, label: b.name }))}
                  onNavigate={go}
                />
              )}
              {categories.length > 0 && (
                <SuggestLinks
                  title="Categories"
                  items={categories.map((c) => ({ href: `/c/${c.path}`, label: c.name, note: c.parent }))}
                  onNavigate={go}
                />
              )}
            </div>
          )}
          {products.length > 0 && (
            <div>
              <p className="eyebrow mb-4 text-taupe-strong">Products</p>
              <ul className="grid gap-x-8 gap-y-2 md:grid-cols-2">
                {products.map((p) => (
                  <li key={p.slug}>
                    <Link href={`/p/${p.slug}`} onClick={go} className="group flex items-center gap-4 py-2">
                      <span className="relative h-20 w-16 shrink-0 overflow-hidden bg-sand">
                        {p.image ? (
                          <MediaImage asset={p.image} sizes="64px" fill alt="" className="object-cover" />
                        ) : (
                          <ProductArt art={p.art} />
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs text-taupe-strong">{p.brandName}</span>
                        <span className="block text-[0.9375rem] leading-snug group-hover:underline group-hover:underline-offset-4">
                          {p.title}
                        </span>
                        <span className="mt-1 block text-sm">
                          {p.priceVaries && <span className="text-taupe-strong">From </span>}
                          {formatCents(p.priceCents)}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                href={searchHref(q)}
                onClick={go}
                className="link-lux mt-6 inline-flex min-h-11 items-center gap-2 text-sm"
              >
                See all results for “{q}” <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SuggestLinks({
  title,
  items,
  onNavigate,
}: {
  title: string;
  items: { href: string; label: string; note?: string | null }[];
  onNavigate: () => void;
}) {
  return (
    <div>
      <p className="eyebrow mb-2 text-taupe-strong">{title}</p>
      <ul>
        {items.map((i) => (
          <li key={i.href}>
            <Link href={i.href} onClick={onNavigate} className="link-lux inline-flex min-h-10 items-center gap-2">
              {i.label}
              {i.note && <span className="text-xs text-taupe-strong">in {i.note}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Discover({ onNavigate }: { onNavigate: () => void }) {
  const recent = useRecentSearches();
  const chip = "inline-flex min-h-10 items-center border border-line px-4 text-sm transition-colors hover:border-ink";
  const chips = (terms: string[]) => (
    <ul className="flex flex-wrap gap-2">
      {terms.map((t) => (
        <li key={t}>
          <Link
            href={searchHref(t)}
            onClick={() => {
              recordSearch(t);
              onNavigate();
            }}
            className={chip}
          >
            {t}
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="mt-8 grid gap-8 sm:grid-cols-2">
      <div className="space-y-8">
        {recent.length > 0 && (
          <div>
            <div className="mb-4 flex items-center justify-between gap-4">
              <p className="eyebrow flex items-center gap-2 text-taupe-strong">
                <History className="size-3.5" aria-hidden="true" /> Recent searches
              </p>
              <button
                type="button"
                onClick={clearSearches}
                className="min-h-8 text-xs text-taupe-strong underline underline-offset-4 hover:text-ink"
              >
                Clear
              </button>
            </div>
            {chips(recent)}
          </div>
        )}
        <div>
          <p className="eyebrow mb-4 flex items-center gap-2 text-taupe-strong">
            <TrendingUp className="size-3.5" aria-hidden="true" /> Trending searches
          </p>
          {chips(trending)}
        </div>
      </div>
      <div>
        <p className="eyebrow mb-4 text-taupe-strong">Popular categories</p>
        <ul className="space-y-1">
          {quickCategories.map((c) => (
            <li key={c.href}>
              <Link
                href={c.href}
                onClick={onNavigate}
                className="link-lux inline-flex min-h-10 items-center font-serif text-xl"
              >
                {c.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
