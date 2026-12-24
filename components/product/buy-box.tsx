"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Heart, Link2, Minus, Plus, Share2 } from "lucide-react";
import { cn } from "cn";
import { WhatsAppIcon } from "@/components/brand/icons";
import { useVariant } from "@/components/product/variant-state";
import { formatCents, percentOff } from "@/lib/format";
import { MAX_QTY } from "@/lib/cart/types";
import { addToBag } from "@/lib/store/cart";
import { openOverlay } from "@/lib/store/ui";
import { toggleWishlist, useWishlist } from "@/lib/store/wishlist";
import type { ProductArtSpec } from "@/lib/catalog/art";
import type { MediaAsset } from "@/lib/media/url";
import type { PdpVariant } from "@/lib/catalog/types";
import { SaleTimer } from "@/components/product/sale-timer";
import { StockAlert } from "@/components/product/stock-alert";

type Props = {
  slug: string;
  title: string;
  brandName: string;
  variants: PdpVariant[];
  availability: "ready" | "preorder";
  preOrderEta: string;
  readyEta: string;
  image: MediaAsset | null;
  art: ProductArtSpec;
  url: string;
  whatsappHref: string;
  sale?: { label: string; endsAt: string | null; countdown: boolean } | null;
};

export function BuyBox(p: Props) {
  const { variant, select } = useVariant();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [buying, setBuying] = useState(false);
  const router = useRouter();
  const saved = useWishlist().includes(p.slug);

  const shades = p.variants.filter((v) => v.shade);
  const sizes = [...new Set(p.variants.map((v) => v.size).filter((s): s is string => !!s))];
  const preorder = p.availability === "preorder";
  const soldOut = !preorder && variant.available <= 0;
  const maxQty = preorder ? MAX_QTY : Math.max(1, Math.min(MAX_QTY, variant.available));
  const off = percentOff(variant.priceCents, variant.compareAtCents);

  /** Picking a size keeps the current shade when that combination exists. */
  function pickSize(size: string) {
    const match =
      p.variants.find((v) => v.size === size && v.shade?.name === variant.shade?.name) ??
      p.variants.find((v) => v.size === size);
    if (match) choose(match.id);
  }
  function choose(id: string) {
    select(id);
    setQty(1);
    setAdded(false);
  }

  async function add() {
    openOverlay("bag");
    setAdded(await addToBag(variant.id, qty));
  }

  /** Adds it, then goes straight to checkout. If it can't be added, the bag opens and says why. */
  async function buyNow() {
    setBuying(true);
    if (await addToBag(variant.id, qty)) router.push("/checkout");
    else openOverlay("bag");
    setBuying(false);
  }

  return (
    <div className="space-y-7">
      {/* Price */}
      <div>
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-2xl font-light tracking-tight">{formatCents(variant.priceCents)}</span>
          {variant.compareAtCents && off && (
            <>
              <s className="text-sm text-taupe-strong">
                <span className="sr-only">was </span>
                {formatCents(variant.compareAtCents)}
              </s>
              <span className="bg-brand-accent px-2 py-0.5 text-[0.6875rem] font-semibold tracking-[0.1em] text-brand-accent-contrast uppercase">
                Save {formatCents(variant.compareAtCents - variant.priceCents)}
              </span>
            </>
          )}
        </p>
        {p.sale && variant.compareAtCents && (
          <p className="mt-2 text-xs font-medium tracking-[0.08em] text-brand-accent-text uppercase">
            {p.sale.label}
            {p.sale.countdown && p.sale.endsAt && (
              <>
                {" · ends in "}
                <SaleTimer endsAt={p.sale.endsAt} />
              </>
            )}
          </p>
        )}
      </div>

      {/* Shades */}
      {shades.length > 0 && (
        <fieldset>
          <legend className="text-xs tracking-[0.14em] uppercase">
            Shade: <span className="tracking-normal text-taupe-strong normal-case">{variant.shade?.name}</span>
          </legend>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {shades
              .filter((v, i, arr) => arr.findIndex((x) => x.shade!.name === v.shade!.name) === i)
              .map((v) => {
                const active = v.shade!.name === variant.shade?.name;
                const out = !preorder && v.available <= 0;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() =>
                      choose(
                        (p.variants.find((x) => x.shade?.name === v.shade!.name && x.size === variant.size) ?? v).id,
                      )
                    }
                    aria-pressed={active}
                    aria-label={`${v.shade!.name}${out ? " (sold out)" : ""}`}
                    title={v.shade!.name}
                    className={cn(
                      "relative size-10 rounded-full ring-offset-2 ring-offset-cream transition",
                      active ? "ring-1 ring-ink" : "ring-1 ring-ink/10 hover:ring-ink/40",
                    )}
                    style={{ background: v.shade!.hex ?? "#d9c7b8" }}
                  >
                    {out && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 m-auto h-px w-full rotate-45 bg-ivory/90 shadow-[0_0_0_0.5px_rgba(0,0,0,0.2)]"
                      />
                    )}
                  </button>
                );
              })}
          </div>
        </fieldset>
      )}

      {/* Sizes */}
      {sizes.length > 1 && (
        <fieldset>
          <legend className="text-xs tracking-[0.14em] uppercase">Size</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {sizes.map((size) => {
              const v = p.variants.find((x) => x.size === size && x.shade?.name === variant.shade?.name);
              const out = !preorder && (!v || v.available <= 0);
              const active = variant.size === size;
              return (
                <button
                  key={size}
                  type="button"
                  onClick={() => pickSize(size)}
                  aria-pressed={active}
                  className={cn(
                    "min-h-11 min-w-16 border px-4 text-sm transition-colors",
                    active ? "border-ink bg-ink text-cream" : "border-line hover:border-ink",
                    out && !active && "text-taupe line-through",
                  )}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {/* Stock + dispatch */}
      <div className="space-y-1.5 text-sm" aria-live="polite">
        {preorder ? (
          <p className="flex items-center gap-2 text-preorder">
            <span className="size-2 rounded-full bg-preorder" aria-hidden="true" />
            Pre-Order · ships in about {p.preOrderEta}
          </p>
        ) : soldOut ? (
          <p className="flex items-center gap-2 text-danger">
            <span className="size-2 rounded-full bg-danger" aria-hidden="true" />
            Sold out{variant.label ? ` in ${variant.label}` : ""}
          </p>
        ) : (
          <p className="flex items-center gap-2 text-success">
            <span className="size-2 rounded-full bg-success" aria-hidden="true" />
            In stock · Ready to dispatch in {p.readyEta}
            {variant.lowStock && <span className="text-danger">— only {variant.available} left</span>}
          </p>
        )}
      </div>

      {/* Quantity + add */}
      <div className="flex gap-3">
        <div className="flex h-13 items-center border border-line" role="group" aria-label="Quantity">
          <button
            type="button"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            disabled={qty <= 1 || soldOut}
            className="grid size-12 place-items-center disabled:text-taupe"
            aria-label="Decrease quantity"
          >
            <Minus className="size-4" />
          </button>
          <output className="w-8 text-center text-sm tabular-nums" aria-label="Quantity">
            {qty}
          </output>
          <button
            type="button"
            onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
            disabled={qty >= maxQty || soldOut}
            className="grid size-12 place-items-center disabled:text-taupe"
            aria-label="Increase quantity"
          >
            <Plus className="size-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={add}
          disabled={soldOut}
          className="flex h-13 flex-1 items-center justify-center gap-2 bg-ink text-xs font-medium tracking-[0.18em] text-cream uppercase transition-colors hover:bg-ink/85 disabled:cursor-not-allowed disabled:bg-taupe"
        >
          {soldOut ? (
            "Sold out"
          ) : added ? (
            <>
              <Check className="size-4" aria-hidden="true" /> Added — add more
            </>
          ) : preorder ? (
            "Pre-order now"
          ) : (
            "Add to bag"
          )}
        </button>
      </div>
      {!soldOut && (
        <button
          type="button"
          onClick={buyNow}
          disabled={buying}
          className="-mt-4 flex h-13 w-full items-center justify-center border border-ink text-xs font-medium tracking-[0.18em] uppercase transition-colors hover:bg-ink hover:text-cream disabled:opacity-60"
        >
          {buying ? "One moment…" : "Buy now"}
        </button>
      )}

      {soldOut ? (
        <StockAlert key={`r-${variant.id}`} variantId={variant.id} kind="restock" />
      ) : (
        !preorder && <StockAlert key={`p-${variant.id}`} variantId={variant.id} kind="price" />
      )}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <button
          type="button"
          onClick={() => toggleWishlist(p.slug)}
          aria-pressed={saved}
          className="inline-flex min-h-11 items-center gap-2 hover:text-brand-accent-text"
        >
          <Heart className={cn("size-4 stroke-[1.4]", saved && "fill-ink")} aria-hidden="true" />
          {saved ? "Saved to wishlist" : "Add to wishlist"}
        </button>
        <ShareButton url={p.url} title={p.title} />
        <a
          href={p.whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-2 hover:text-brand-accent-text"
        >
          <WhatsAppIcon className="size-4" /> Ask on WhatsApp
        </a>
      </div>
    </div>
  );
}

function ShareButton({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        /* cancelled — fall through to copy */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked */
    }
  }
  return (
    <button
      type="button"
      onClick={share}
      className="inline-flex min-h-11 items-center gap-2 hover:text-brand-accent-text"
    >
      {copied ? (
        <Link2 className="size-4 stroke-[1.4]" aria-hidden="true" />
      ) : (
        <Share2 className="size-4 stroke-[1.4]" aria-hidden="true" />
      )}
      <span aria-live="polite">{copied ? "Link copied" : "Share"}</span>
    </button>
  );
}
