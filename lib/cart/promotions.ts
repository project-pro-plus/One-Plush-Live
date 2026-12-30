/**
 * Automatic offers (Section 6). Every offer is a sale: percent or rupees off each covered
 * item, with an optional minimum order and an optional most-off-per-order cap. Pure
 * functions on integer cents — no database, no clock — so the bag, checkout and the final
 * order always agree, and it's unit-tested.
 *
 * Priority: offers are tried from the highest priority down (the order of Admin → Offers).
 * Each item gets only the first offer that takes something off it; a later offer only works
 * on items no earlier offer reduced. "Can combine" only decides whether a discount code may
 * be used as well.
 */
import { inScope, lineTotal, split, subtotalOf, type CouponRule, type PriceLine } from "@/lib/cart/pricing";

/**
 * Only "sale" is made now. "flash_sale" (older offers) works the same way; the other kinds
 * are kept so older offers and orders still load, but they no longer do anything.
 */
export type PromoKind = "sale" | "flash_sale" | "buy_x_get_y" | "gift_with_purchase" | "tiered" | "free_delivery";

export type PromoRule = {
  id: string;
  kind: PromoKind;
  /** Shown to the shopper, e.g. "Festive Fragrance Sale". */
  label: string;
  priority: number;
  combinable: boolean;
  scope: CouponRule["scope"];
  discount?: { type: "percent" | "fixed"; value: number; maxCents: number | null } | null;
  /** The bag must reach this before the offer applies. */
  minOrderCents?: number | null;
  /** For the countdown on product pages (shown whenever there is an end date). */
  endsAt?: string | null;
};

export type AppliedPromo = { id: string; kind: PromoKind; label: string; amountCents: number };

export type PromoOutcome = {
  /** Taken off each line (same order as the lines). */
  perLine: number[];
  discountCents: number;
  applied: AppliedPromo[];
  /** Offers no longer give free delivery or gifts: always false / null (kept for the bag's shape). */
  freeDelivery: boolean;
  gift: { promotionId: string; label: string; productId: string; variantId: string } | null;
  /** True when an offer in use can't be combined with a discount code. */
  exclusive: boolean;
};

export const NO_PROMOS: PromoOutcome = {
  perLine: [],
  discountCents: 0,
  applied: [],
  freeDelivery: false,
  gift: null,
  exclusive: false,
};

export const isSaleRule = (r: PromoRule) => (r.kind === "sale" || r.kind === "flash_sale") && !!r.discount;

/** What one sale takes off each line, given what is still left to pay and which lines are already used. */
function effectOf(rule: PromoRule, lines: PriceLine[], left: number[], taken: boolean[]): number[] | null {
  const d = rule.discount;
  if (!isSaleRule(rule) || !d || d.value <= 0) return null;
  const eligible = lines.map((l, i) => (!taken[i] && inScope(l, rule.scope) ? left[i] : 0));
  if (!eligible.some((x) => x > 0)) return null;
  let per = lines.map((l, i) => {
    if (!eligible[i]) return 0;
    const off = d.type === "percent" ? Math.round((eligible[i] * Math.min(100, d.value)) / 100) : d.value * l.qty;
    return Math.min(off, eligible[i]);
  });
  const total = per.reduce((a, b) => a + b, 0);
  if (d.maxCents != null && total > d.maxCents) per = split(d.maxCents, per);
  return per.some((x) => x > 0) ? per : null;
}

export function applyPromotions(rules: PromoRule[], lines: PriceLine[]): PromoOutcome {
  if (!lines.length || !rules.length) return { ...NO_PROMOS, perLine: lines.map(() => 0) };
  const subtotal = subtotalOf(lines);
  const left = lines.map(lineTotal);
  const perLine = lines.map(() => 0);
  const taken = lines.map(() => false);
  const applied: AppliedPromo[] = [];
  const used: PromoRule[] = [];

  const sorted = [...rules].sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id));
  for (const rule of sorted) {
    if (rule.minOrderCents && subtotal < rule.minOrderCents) continue;
    const per = effectOf(rule, lines, left, taken);
    if (!per) continue;
    per.forEach((x, i) => {
      perLine[i] += x;
      left[i] -= x;
      if (x > 0) taken[i] = true;
    });
    used.push(rule);
    applied.push({
      id: rule.id,
      kind: rule.kind,
      label: rule.label,
      amountCents: per.reduce((a, b) => a + b, 0),
    });
  }

  return {
    ...NO_PROMOS,
    perLine,
    discountCents: perLine.reduce((a, b) => a + b, 0),
    applied,
    exclusive: used.some((u) => !u.combinable),
  };
}

/**
 * The price a shopper sees on a product: the highest-priority sale that covers it.
 * Offers with a minimum order are left out — their discount shows in the bag once it is reached.
 */
export function salePrice(
  rules: PromoRule[],
  line: Pick<PriceLine, "productId" | "brandId" | "categoryIds" | "unitPriceCents" | "onSale">,
): { priceCents: number; rule: PromoRule } | null {
  let best: { priceCents: number; rule: PromoRule } | null = null;
  for (const r of rules) {
    if (!isSaleRule(r) || !r.discount || r.minOrderCents) continue;
    if (!inScope({ ...line, qty: 1, weightGrams: 0 }, r.scope)) continue;
    const off =
      r.discount.type === "percent"
        ? Math.round((line.unitPriceCents * Math.min(100, r.discount.value)) / 100)
        : r.discount.value;
    const capped = r.discount.maxCents != null ? Math.min(off, r.discount.maxCents) : off;
    const price = Math.max(0, line.unitPriceCents - capped);
    if (
      price < line.unitPriceCents &&
      (!best || r.priority > best.rule.priority || (r.priority === best.rule.priority && price < best.priceCents))
    )
      best = { priceCents: price, rule: r };
  }
  return best;
}
