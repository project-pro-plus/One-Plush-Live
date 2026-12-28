/**
 * What variants inherit from their product (client-safe, no I/O).
 *
 * The product holds the usual price, sale price, size and color in `base`. Every variant still
 * stores its own final values, so the store, bag and checkout read them directly. In the product
 * form a variant's field is empty while it matches the product, and filled in where it differs.
 */
export type Color = { name?: string | null; hex?: string | null };
/** As stored: what is charged, and the higher usual price when it is reduced. */
export type StoredPrice = { priceCents: number; compareAtCents?: number | null };
/** As typed: the usual price, and a lower sale price or none. */
export type TypedPrice = { price: number; sale: number | null };
export type VariantBase = StoredPrice & { size?: string | null; color?: Color | null };

export const toTyped = (s: StoredPrice): TypedPrice =>
  s.compareAtCents != null && s.compareAtCents > s.priceCents
    ? { price: s.compareAtCents, sale: s.priceCents }
    : { price: s.priceCents, sale: null };

export const toStored = (t: TypedPrice): StoredPrice =>
  t.sale != null && t.sale < t.price
    ? { priceCents: t.sale, compareAtCents: t.price }
    : { priceCents: t.price, compareAtCents: undefined };

/** A variant with its own price does not take the product's sale price: that belongs to the product's price. */
export const inheritPrice = (base: TypedPrice, own: { price: number | null; sale: number | null }): TypedPrice => ({
  price: own.price ?? base.price,
  sale: own.sale ?? (own.price == null ? base.sale : null),
});

/** The opposite of inheritPrice: only what differs from the product (null = inherited). */
export function ownPrice(base: TypedPrice, v: TypedPrice): { price: number | null; sale: number | null } {
  if (v.price !== base.price) return { price: v.price, sale: v.sale };
  if (v.sale === base.sale) return { price: null, sale: null };
  // Same price, but not on sale while the product is: the price itself has to be the variant's own.
  return v.sale == null ? { price: v.price, sale: null } : { price: null, sale: v.sale };
}

const colorKey = (c: Color | null | undefined) => `${c?.name ?? ""}|${(c?.hex ?? "").toLowerCase()}`;
export const sameColor = (a: Color | null | undefined, b: Color | null | undefined) => colorKey(a) === colorKey(b);
export const hasColor = (c: Color | null | undefined): c is Color => !!(c?.name || c?.hex);

/** Base values for a product that has none yet: the default variant's price, and a size or color all variants share. */
export function baseFrom(variants: (VariantBase & { isDefault?: boolean })[]): VariantBase {
  const first = variants.find((v) => v.isDefault) ?? variants[0];
  const { priceCents, compareAtCents } = toStored(toTyped(first));
  return {
    priceCents,
    compareAtCents,
    size: first.size && variants.every((v) => v.size === first.size) ? first.size : undefined,
    color:
      hasColor(first.color) && variants.every((v) => sameColor(v.color, first.color))
        ? { name: first.color.name ?? undefined, hex: first.color.hex ?? undefined }
        : undefined,
  };
}

/** "Berry · 20 g" */
export const variantLabel = (v: { name?: string | null; color?: Color | null; size?: string | null }) =>
  v.name || [v.color?.name, v.size].filter(Boolean).join(" · ");
