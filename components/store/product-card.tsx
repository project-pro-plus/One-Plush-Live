"use client";

import Link from "next/link";
import { ArrowRight, Heart, Plus, Star } from "lucide-react";
import { cn } from "cn";
import { MediaImage } from "@/components/media/media-image";
import { ProductArt } from "@/components/store/product-art";
import { formatCents, percentOff } from "@/lib/format";
import { addToBag } from "@/lib/store/cart";
import { openOverlay } from "@/lib/store/ui";
import { toggleWishlist, useWishlist } from "@/lib/store/wishlist";
import type { Badge, CardProduct } from "@/lib/catalog/types";

const badgeLabel: Record<Badge, string> = {
  offer: "On offer",
  new: "New",
  "pre-order": "Pre-Order",
  "low-stock": "Low stock",
  "sold-out": "Sold out",
  "best-seller": "Best seller",
};

/** Grid: 2 cols mobile / 3 tablet / 4 desktop (Image Rules 12A.3). */
const GRID_SIZES = "(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 25vw";

export function ProductCard({
  product,
  layout = "grid",
  lcp = false,
  className,
}: {
  product: CardProduct;
  layout?: "grid" | "list";
  /** Only the first card of a page without a banner (one LCP image per page). */
  lcp?: boolean;
  className?: string;
}) {
  const wishlist = useWishlist();
  const saved = wishlist.includes(product.slug);
  const href = `/p/${product.slug}`;
  const off = percentOff(product.priceCents, product.compareAtCents);
  const soldOut = product.badges.includes("sold-out");
  const isPreOrder = product.availability === "preorder";
  const needsChoice = product.variantCount > 1;
  const choiceLabel = product.shades.length ? "Choose shade" : "Choose size";
  const list = layout === "list";

  function quickAdd() {
    void addToBag(product.defaultVariant.id);
    openOverlay("bag");
  }

  const media = (
    <div
      className={cn("relative overflow-hidden bg-sand", list ? "aspect-[4/5] w-28 shrink-0 sm:w-40" : "aspect-[4/5]")}
    >
      <Link href={href} tabIndex={-1} aria-hidden="true" className="absolute inset-0">
        {product.image ? (
          <>
            <MediaImage
              asset={product.image}
              sizes={list ? "160px" : GRID_SIZES}
              fill
              lcp={lcp}
              alt=""
              className={cn(
                "object-cover transition-[transform,opacity] duration-[1.2s] ease-[var(--ease-lux)] group-hover/card:scale-[1.04]",
                product.hoverImage && "[@media(hover:hover)]:group-hover/card:opacity-0",
              )}
            />
            {product.hoverImage && (
              <MediaImage
                asset={product.hoverImage}
                sizes={list ? "160px" : GRID_SIZES}
                fill
                alt=""
                className="object-cover opacity-0 transition-opacity duration-700 [@media(hover:hover)]:group-hover/card:opacity-100"
              />
            )}
          </>
        ) : (
          <ProductArt
            art={product.art}
            className="transition-transform duration-[1.2s] ease-[var(--ease-lux)] group-hover/card:scale-[1.04]"
          />
        )}
      </Link>

      {/* Badges */}
      <div className="pointer-events-none absolute top-3 left-3 flex flex-col items-start gap-1.5">
        {off && !soldOut && (
          <span className="bg-brand-accent px-2 py-1 text-[0.625rem] font-semibold tracking-[0.12em] text-brand-accent-contrast uppercase">
            −{off}%
          </span>
        )}
        {product.badges
          .filter((b) => b !== "best-seller")
          .map((b) => (
            <span
              key={b}
              className={cn(
                "bg-ivory/90 px-2 py-1 text-[0.625rem] font-semibold tracking-[0.12em] uppercase backdrop-blur-sm",
                b === "pre-order" && "text-preorder",
                (b === "low-stock" || b === "sold-out") && "text-danger",
                b === "offer" && "text-brand-accent-text",
                b === "new" && "text-ink",
              )}
            >
              {badgeLabel[b]}
            </span>
          ))}
      </div>

      {/* Wishlist */}
      <button
        type="button"
        onClick={() => toggleWishlist(product.slug)}
        aria-pressed={saved}
        aria-label={saved ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
        className="absolute top-2 right-2 grid size-11 place-items-center rounded-full text-ink transition-colors hover:bg-ivory/80"
      >
        <Heart className={cn("size-[18px] stroke-[1.4]", saved && "fill-ink")} />
      </button>

      {/* Quick add / choose option — round button on touch, slide-up bar on pointer devices */}
      {!list && !soldOut && (
        <QuickAction
          href={needsChoice ? href : undefined}
          onAdd={needsChoice ? undefined : quickAdd}
          label={needsChoice ? choiceLabel : isPreOrder ? "Pre-order" : "Quick add"}
          name={product.title}
          choice={needsChoice}
        />
      )}
    </div>
  );

  return (
    <article className={cn("group/card relative flex", list ? "flex-row gap-5" : "flex-col", className)}>
      {media}
      <div className={cn("flex flex-1 flex-col gap-1", list ? "py-1" : "pt-4")}>
        <p className="eyebrow text-taupe-strong">{product.brandName}</p>
        <h3 className="font-sans text-[0.9375rem] leading-snug font-normal tracking-normal text-ink">
          <Link href={href} className="link-lux">
            {product.title}
          </Link>
        </h3>
        <div className="mt-0.5 flex items-center gap-1 text-xs text-taupe-strong">
          {product.reviewCount > 0 && (
            <>
              <Star className="size-3 fill-champagne stroke-champagne" aria-hidden="true" />
              <span>
                {product.rating.toFixed(1)}
                <span className="sr-only"> out of 5 stars,</span> ({product.reviewCount}
                <span className="sr-only"> reviews</span>)
              </span>
            </>
          )}
          {product.size && <span className="ml-auto">{product.size}</span>}
        </div>
        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-2">
          <span className="text-sm font-medium text-ink">
            {product.priceVaries && <span className="font-normal text-taupe-strong">From </span>}
            {formatCents(product.priceCents)}
          </span>
          {product.compareAtCents && off && (
            <s className="text-xs text-taupe-strong">
              <span className="sr-only">was </span>
              {formatCents(product.compareAtCents)}
            </s>
          )}
        </div>
        {product.shades.length > 0 && (
          <ul className="flex items-center gap-1.5 pt-2" aria-label={`${product.shades.length} shades available`}>
            {product.shades.slice(0, 6).map((s) => (
              <li
                key={s.hex}
                title={s.name}
                className="size-3.5 rounded-full ring-1 ring-ink/10 ring-offset-1 ring-offset-cream"
                style={{ background: s.hex }}
              />
            ))}
            {product.shades.length > 6 && (
              <li className="text-[0.6875rem] text-taupe-strong">+{product.shades.length - 6}</li>
            )}
          </ul>
        )}
        {list && (
          <div className="pt-3">
            {soldOut ? (
              <span className="text-xs tracking-[0.12em] text-danger uppercase">Sold out</span>
            ) : needsChoice ? (
              <Link
                href={href}
                className="link-lux inline-flex items-center gap-1.5 text-xs tracking-[0.14em] uppercase"
              >
                {choiceLabel} <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={quickAdd}
                className="inline-flex min-h-10 items-center gap-2 border border-ink px-4 text-xs tracking-[0.14em] uppercase transition-colors hover:bg-ink hover:text-cream"
              >
                <Plus className="size-3.5" aria-hidden="true" /> {isPreOrder ? "Pre-order" : "Add to bag"}
                <span className="sr-only"> {product.title}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

function QuickAction({
  href,
  onAdd,
  label,
  name,
  choice,
}: {
  href?: string;
  onAdd?: () => void;
  label: string;
  name: string;
  choice: boolean;
}) {
  const cls = cn(
    // Touch screens: compact round button that doesn't cover the product.
    "absolute right-2 bottom-2 grid size-11 place-items-center rounded-full bg-ivory/95 text-ink shadow-sm backdrop-blur-sm transition-all duration-500 ease-[var(--ease-lux)] hover:bg-ink hover:text-cream",
    // Mouse/trackpad: full-width bar that slides up on hover or keyboard focus.
    "[@media(hover:hover)]:inset-x-3 [@media(hover:hover)]:bottom-3 [@media(hover:hover)]:flex [@media(hover:hover)]:h-11 [@media(hover:hover)]:w-auto [@media(hover:hover)]:items-center [@media(hover:hover)]:justify-center [@media(hover:hover)]:gap-2 [@media(hover:hover)]:rounded-none [@media(hover:hover)]:shadow-none",
    "[@media(hover:hover)]:translate-y-3 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within/card:translate-y-0 [@media(hover:hover)]:group-focus-within/card:opacity-100 [@media(hover:hover)]:group-hover/card:translate-y-0 [@media(hover:hover)]:group-hover/card:opacity-100",
  );
  const Icon = choice ? ArrowRight : Plus;
  const inner = (
    <>
      <Icon className="size-4 stroke-[1.5] [@media(hover:hover)]:size-3.5" aria-hidden="true" />
      <span className="text-[0.68rem] font-medium tracking-[0.16em] uppercase [@media(hover:none)]:sr-only">
        {label}
      </span>
      <span className="sr-only"> {name}</span>
    </>
  );
  return href ? (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  ) : (
    <button type="button" onClick={onAdd} className={cls}>
      {inner}
    </button>
  );
}
