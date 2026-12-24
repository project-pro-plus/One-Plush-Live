/**
 * Every rule that turns a bag into an amount to pay. Pure functions on integer
 * cents — no database, no clock — so the same code prices the bag page, the
 * checkout summary and the final order, and is fully unit-tested.
 */
import type { DeliveryMethod, PaymentMethod, Totals } from "@/lib/cart/types";

export type PriceLine = {
  productId: string;
  brandId: string;
  categoryIds: string[];
  unitPriceCents: number;
  /** Already reduced (has a higher compare-at price). */
  onSale: boolean;
  qty: number;
  weightGrams: number;
};

export type CouponRule = {
  type: "percent" | "fixed" | "free_delivery";
  /** Percent (1–100), or cents for `fixed`. */
  value: number;
  minOrderCents: number;
  maxDiscountCents: number | null;
  scope: {
    allProducts: boolean;
    products: string[];
    brands: string[];
    categories: string[];
    excludeProducts: string[];
    excludeBrands: string[];
    excludeCategories: string[];
    excludeSaleItems: boolean;
  };
};

export const lineTotal = (l: Pick<PriceLine, "unitPriceCents" | "qty">) => l.unitPriceCents * l.qty;
export const subtotalOf = (lines: PriceLine[]) => lines.reduce((n, l) => n + lineTotal(l), 0);

export function inScope(l: PriceLine, s: CouponRule["scope"]): boolean {
  if (s.excludeSaleItems && l.onSale) return false;
  if (s.excludeProducts.includes(l.productId) || s.excludeBrands.includes(l.brandId)) return false;
  if (l.categoryIds.some((c) => s.excludeCategories.includes(c))) return false;
  if (s.allProducts) return true;
  return (
    s.products.includes(l.productId) ||
    s.brands.includes(l.brandId) ||
    l.categoryIds.some((c) => s.categories.includes(c))
  );
}

export type CouponOutcome =
  | { ok: true; discountCents: number; freeDelivery: boolean; perLine: number[] }
  | { ok: false; reason: "min_order" | "no_items"; shortByCents?: number };

/** What a coupon takes off, split per line (so refunds and invoices add up to the cent). */
export function applyCoupon(rule: CouponRule, lines: PriceLine[]): CouponOutcome {
  const subtotal = subtotalOf(lines);
  if (subtotal < rule.minOrderCents)
    return { ok: false, reason: "min_order", shortByCents: rule.minOrderCents - subtotal };
  const eligible = lines.map((l) => (inScope(l, rule.scope) ? lineTotal(l) : 0));
  const eligibleSum = eligible.reduce((a, b) => a + b, 0);
  if (eligibleSum === 0) return { ok: false, reason: "no_items" };
  if (rule.type === "free_delivery")
    return { ok: true, discountCents: 0, freeDelivery: true, perLine: lines.map(() => 0) };

  let discount = rule.type === "percent" ? Math.round((eligibleSum * Math.min(100, rule.value)) / 100) : rule.value;
  if (rule.maxDiscountCents != null) discount = Math.min(discount, rule.maxDiscountCents);
  discount = Math.min(discount, eligibleSum);
  return { ok: true, discountCents: discount, freeDelivery: false, perLine: split(discount, eligible) };
}

/** Splits an amount in proportion to the weights: parts add up exactly, and none exceeds its weight. */
export function split(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const amount = Math.min(total, sum);
  if (!sum) return weights.map(() => 0);
  const parts = weights.map((w) => Math.floor((amount * w) / sum));
  let left = amount - parts.reduce((a, b) => a + b, 0);
  for (let i = 0; left > 0; i = (i + 1) % weights.length) {
    if (weights[i] > parts[i]) {
      parts[i]++;
      left--;
    }
  }
  return parts;
}

export type ZoneRates = {
  baseCents: number;
  baseWeightGrams: number;
  perExtraKgCents: number;
  express: { available: boolean; surchargeCents: number };
};

/** Standard: base rate + each started extra kg, or free over the threshold. Express adds its surcharge. */
export function deliveryCost(
  zone: ZoneRates,
  method: DeliveryMethod,
  weightGrams: number,
  free: boolean,
): number | null {
  if (method === "express" && !zone.express.available) return null;
  const extraKg = Math.max(0, Math.ceil((weightGrams - zone.baseWeightGrams) / 1000));
  const standard = free ? 0 : zone.baseCents + extraKg * zone.perExtraKgCents;
  return method === "express" ? standard + zone.express.surchargeCents : standard;
}

export function computeTotals(input: {
  subtotalCents: number;
  discountCents: number;
  deliveryCents: number;
  giftWrapCents: number;
  codFeeCents: number;
  payment: PaymentMethod | null;
  vatPercent: number;
  pricesIncludeVat: boolean;
}): Totals {
  const codFeeCents = input.payment === "cod" ? input.codFeeCents : 0;
  const net = input.subtotalCents - input.discountCents + input.deliveryCents + input.giftWrapCents + codFeeCents;
  const taxCents = input.vatPercent
    ? Math.round(
        input.pricesIncludeVat ? (net * input.vatPercent) / (100 + input.vatPercent) : (net * input.vatPercent) / 100,
      )
    : 0;
  return {
    subtotalCents: input.subtotalCents,
    discountCents: input.discountCents,
    deliveryCents: input.deliveryCents,
    giftWrapCents: input.giftWrapCents,
    codFeeCents,
    taxCents,
    taxIncluded: input.pricesIncludeVat,
    totalCents: input.pricesIncludeVat ? net : net + taxCents,
  };
}
