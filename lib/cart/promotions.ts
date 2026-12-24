/**
 * Automatic offers (Section 6): sales, flash sales, buy-X-get-Y, spend-and-save tiers,
 * free delivery and gift with purchase. Pure functions on integer cents — no database,
 * no clock — so the bag, checkout and the final order always agree, and it's unit-tested.
 *
 * Stacking: offers are tried from the highest priority down. The first that applies is
 * always used; each further one is used only if it AND every offer already used are marked
 * "can combine". A coupon follows the same rule against the offers in use.
 */
import { inScope, lineTotal, split, type CouponRule, type PriceLine } from "@/lib/cart/pricing";

export type PromoKind = "sale" | "flash_sale" | "buy_x_get_y" | "gift_with_purchase" | "tiered" | "free_delivery";

export type PromoRule = {
  id: string;
  kind: PromoKind;
  /** Shown to the shopper, e.g. "Festive Fragrance Flash Sale". */
  label: string;
  priority: number;
  combinable: boolean;
  scope: CouponRule["scope"];
  discount?: { type: "percent" | "fixed"; value: number; maxCents: number | null } | null;
  buyXGetY?: { buyQty: number; getQty: number; getPercentOff: number } | null;
  gift?: { thresholdCents: number; productId: string; variantId: string } | null;
  tiers?: { minSubtotalCents: number; percent: number }[];
  freeDeliveryMinCents?: number | null;
  /** For the countdown on product pages. */
  endsAt?: string | null;
  showCountdown?: boolean;
};

export type AppliedPromo = { id: string; kind: PromoKind; label: string; amountCents: number };

export type PromoOutcome = {
  /** Taken off each line (same order as the lines). */
  perLine: number[];
  discountCents: number;
  applied: AppliedPromo[];
  freeDelivery: boolean;
  gift: { promotionId: string; label: string; productId: string; variantId: string } | null;
  /** True when an offer in use can't be combined with anything else (coupons included). */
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

type Effect = { perLine: number[]; freeDelivery?: boolean; gift?: PromoOutcome["gift"] } | null;

/** What one offer would do to the bag, given what is still left to pay on each line. */
function effectOf(rule: PromoRule, lines: PriceLine[], left: number[]): Effect {
  const eligible = lines.map((l, i) => (inScope(l, rule.scope) ? left[i] : 0));
  const eligibleSum = eligible.reduce((a, b) => a + b, 0);
  const zero = () => lines.map(() => 0);

  switch (rule.kind) {
    case "sale":
    case "flash_sale": {
      const d = rule.discount;
      if (!d || d.value <= 0 || eligibleSum === 0) return null;
      let per = lines.map((l, i) => {
        if (!eligible[i]) return 0;
        const off = d.type === "percent" ? Math.round((eligible[i] * Math.min(100, d.value)) / 100) : d.value * l.qty;
        return Math.min(off, eligible[i]);
      });
      const total = per.reduce((a, b) => a + b, 0);
      if (d.maxCents != null && total > d.maxCents) per = split(d.maxCents, per);
      return per.some((x) => x > 0) ? { perLine: per } : null;
    }
    case "buy_x_get_y": {
      const b = rule.buyXGetY;
      if (!b || b.buyQty < 1 || b.getQty < 1) return null;
      // Every unit in the offer, dearest first; in each group of (buy + get) the cheapest `get` are reduced.
      const units = lines.flatMap((l, i) =>
        eligible[i] ? Array.from({ length: l.qty }, () => ({ line: i, cents: Math.floor(left[i] / l.qty) })) : [],
      );
      units.sort((x, y) => y.cents - x.cents);
      const group = b.buyQty + b.getQty;
      const per = zero();
      for (let g = 0; g + group <= units.length; g += group) {
        for (const u of units.slice(g + b.buyQty, g + group)) {
          per[u.line] += Math.round((u.cents * Math.min(100, b.getPercentOff || 100)) / 100);
        }
      }
      return per.some((x) => x > 0) ? { perLine: per.map((x, i) => Math.min(x, left[i])) } : null;
    }
    case "tiered": {
      const tier = [...(rule.tiers ?? [])]
        .sort((x, y) => y.minSubtotalCents - x.minSubtotalCents)
        .find((t) => eligibleSum > 0 && eligibleSum >= t.minSubtotalCents);
      if (!tier) return null;
      const off = Math.min(eligibleSum, Math.round((eligibleSum * Math.min(100, tier.percent)) / 100));
      return off > 0 ? { perLine: split(off, eligible) } : null;
    }
    case "free_delivery":
      return eligibleSum > 0 && eligibleSum >= (rule.freeDeliveryMinCents ?? 0)
        ? { perLine: zero(), freeDelivery: true }
        : null;
    case "gift_with_purchase": {
      const g = rule.gift;
      if (!g?.productId || !g.variantId || eligibleSum === 0 || eligibleSum < g.thresholdCents) return null;
      return {
        perLine: zero(),
        gift: { promotionId: rule.id, label: rule.label, productId: g.productId, variantId: g.variantId },
      };
    }
  }
}

export function applyPromotions(rules: PromoRule[], lines: PriceLine[]): PromoOutcome {
  if (!lines.length || !rules.length) return { ...NO_PROMOS, perLine: lines.map(() => 0) };
  const left = lines.map(lineTotal);
  const perLine = lines.map(() => 0);
  const applied: AppliedPromo[] = [];
  const used: PromoRule[] = [];
  let freeDelivery = false;
  let gift: PromoOutcome["gift"] = null;

  // Highest priority first; on a tie, money-off offers before perks, then a stable order.
  const order = (k: PromoKind) => (k === "gift_with_purchase" || k === "free_delivery" ? 1 : 0);
  const sorted = [...rules].sort(
    (a, b) => b.priority - a.priority || order(a.kind) - order(b.kind) || a.id.localeCompare(b.id),
  );

  for (const rule of sorted) {
    if (used.length && !(rule.combinable && used.every((u) => u.combinable))) continue;
    if (rule.kind === "gift_with_purchase" && gift) continue;
    const e = effectOf(rule, lines, left);
    if (!e) continue;
    const amount = e.perLine.reduce((a, b) => a + b, 0);
    e.perLine.forEach((x, i) => {
      perLine[i] += x;
      left[i] -= x;
    });
    if (e.freeDelivery) freeDelivery = true;
    if (e.gift) gift = e.gift;
    used.push(rule);
    applied.push({ id: rule.id, kind: rule.kind, label: rule.label, amountCents: amount });
  }

  return {
    perLine,
    discountCents: perLine.reduce((a, b) => a + b, 0),
    applied,
    freeDelivery,
    gift,
    exclusive: used.some((u) => !u.combinable),
  };
}

/** The price a shopper sees on a product, after the best sale that covers it. */
export function salePrice(
  rules: PromoRule[],
  line: Pick<PriceLine, "productId" | "brandId" | "categoryIds" | "unitPriceCents" | "onSale">,
): { priceCents: number; rule: PromoRule } | null {
  let best: { priceCents: number; rule: PromoRule } | null = null;
  for (const r of rules) {
    if ((r.kind !== "sale" && r.kind !== "flash_sale") || !r.discount) continue;
    const l = { ...line, qty: 1, weightGrams: 0 };
    if (!inScope(l, r.scope)) continue;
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
