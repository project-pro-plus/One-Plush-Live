"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ShoppingBag, X } from "lucide-react";
import { cn } from "cn";
import { inputClass } from "@/components/auth/fields";
import {
  CartLineRow,
  CartNotices,
  CouponForm,
  FreeDeliveryBar,
  GiftWrap,
  LineThumb,
  SummaryRows,
} from "@/components/cart/parts";
import { Button } from "@/components/ui/button";
import type { Quote } from "@/lib/cart/types";
import { DISTRICT_NAMES } from "@/lib/config/geo";
import { formatCents } from "@/lib/format";
import { moveToBag, removeSaved, useCart } from "@/lib/store/cart";
import { fetchQuote } from "@/lib/store/quote";

const DISTRICTS = [...DISTRICT_NAMES].sort();

export function CartPage() {
  const { view, ready, version } = useCart();
  const [district, setDistrict] = useState("");
  const [quote, setQuote] = useState<{ district: string; data: Quote } | null>(null);

  useEffect(() => {
    if (!district) return;
    const ctrl = new AbortController();
    void fetchQuote({ district }, ctrl.signal).then((data) => data && setQuote({ district, data }));
    return () => ctrl.abort();
  }, [district, version]);
  const estimate = district && quote?.district === district ? quote.data : null;

  if (!ready) return <p className="py-20 text-center text-sm text-taupe-strong">Loading your bag…</p>;

  return (
    <>
      <CartNotices className="mb-6" />
      {view.lines.length === 0 ? (
        <div className="flex flex-col items-center gap-5 border-y border-line py-20 text-center">
          <ShoppingBag className="size-10 stroke-[1] text-taupe" aria-hidden="true" />
          <p className="font-serif text-3xl font-light">Your bag is empty</p>
          <Button asChild>
            <Link href="/best-sellers">Shop best sellers</Link>
          </Button>
        </div>
      ) : (
        <div className="grid gap-10 lg:grid-cols-[1fr_24rem] lg:gap-16">
          <div className="space-y-8">
            <FreeDeliveryBar cart={view} />
            <ul className="divide-y divide-line border-y border-line">
              {view.lines.map((l) => (
                <CartLineRow key={l.variantId} line={l} />
              ))}
            </ul>
            <GiftWrap />
          </div>

          <aside
            aria-labelledby="summary"
            className="h-fit bg-ivory p-6 sm:p-8 lg:sticky lg:top-[calc(var(--header-total)+1.5rem)]"
          >
            <h2 id="summary" className="font-serif text-2xl font-light">
              Order summary
            </h2>
            <div className="mt-6 space-y-6">
              <CouponForm />
              <div>
                <label htmlFor="cart-district" className="text-xs text-taupe-strong">
                  Estimate delivery to
                </label>
                <select
                  id="cart-district"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className={cn(inputClass, "mt-1.5 h-11")}
                >
                  <option value="">Choose your district</option>
                  {DISTRICTS.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
                {estimate && (
                  <ul className="mt-2 space-y-0.5 text-xs text-taupe-strong">
                    {estimate.delivery.map((d) => (
                      <li key={d.method}>
                        {d.method === "express" ? "Express" : "Standard"}:{" "}
                        {d.costCents ? formatCents(d.costCents) : "Free"} · {d.eta}
                      </li>
                    ))}
                    {!estimate.delivery.length && <li>We can’t deliver there at the moment.</li>}
                  </ul>
                )}
              </div>
              <SummaryRows cart={view} totals={estimate?.totals ?? null} />
              {view.count > 0 && (
                <Button asChild className="w-full">
                  <Link href="/checkout">Checkout</Link>
                </Button>
              )}
            </div>
          </aside>
        </div>
      )}

      {view.saved.length > 0 && (
        <section aria-labelledby="saved" className="mt-20">
          <h2 id="saved" className="font-serif text-3xl font-light">
            Saved for later
          </h2>
          <ul className="mt-6 grid gap-x-10 border-t border-line md:grid-cols-2">
            {view.saved.map((l) => (
              <li key={l.variantId} className="flex gap-4 border-b border-line py-5">
                <LineThumb line={l} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <p className="eyebrow text-taupe-strong">{l.brandName}</p>
                  <Link href={`/p/${l.slug}`} className="mt-1 text-sm leading-snug">
                    {l.title}
                  </Link>
                  {l.variant && <p className="mt-0.5 text-xs text-taupe-strong">{l.variant}</p>}
                  <div className="mt-auto flex items-center gap-4 pt-2 text-sm">
                    <span>{formatCents(l.priceCents)}</span>
                    {l.issue ? (
                      <span className="text-xs text-danger">
                        {l.issue === "sold_out" ? "Sold out" : "No longer available"}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => moveToBag(l.variantId)}
                        className="min-h-10 text-xs underline underline-offset-4"
                      >
                        Move to bag<span className="sr-only">: {l.title}</span>
                      </button>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeSaved(l.variantId)}
                  className="grid size-10 shrink-0 place-items-center text-taupe-strong hover:text-ink"
                  aria-label={`Remove ${l.title} from saved items`}
                >
                  <X className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
