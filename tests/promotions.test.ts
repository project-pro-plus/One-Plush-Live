import { describe, expect, it } from "vitest";
import type { CouponRule, PriceLine } from "@/lib/cart/pricing";
import { applyPromotions, salePrice, type PromoRule } from "@/lib/cart/promotions";

const line = (o: Partial<PriceLine> = {}): PriceLine => ({
  productId: "p1",
  brandId: "b1",
  categoryIds: ["c1"],
  unitPriceCents: 100000,
  onSale: false,
  qty: 1,
  weightGrams: 300,
  ...o,
});
const everything: CouponRule["scope"] = {
  allProducts: true,
  products: [],
  brands: [],
  categories: [],
  excludeProducts: [],
  excludeBrands: [],
  excludeCategories: [],
  excludeSaleItems: false,
};
const promo = (o: Partial<PromoRule> & Pick<PromoRule, "kind">): PromoRule => ({
  id: o.kind,
  label: o.kind,
  priority: 0,
  combinable: false,
  scope: everything,
  ...o,
});

const pct = (value: number, maxCents: number | null = null) => ({ type: "percent" as const, value, maxCents });

describe("automatic offers (sales)", () => {
  it("a category sale takes its percentage off only those lines", () => {
    const sale = promo({
      kind: "sale",
      discount: pct(25),
      scope: { ...everything, allProducts: false, categories: ["frag"] },
    });
    const r = applyPromotions(
      [sale],
      [line({ categoryIds: ["frag"], unitPriceCents: 2000000 }), line({ productId: "p2" })],
    );
    expect(r.perLine).toEqual([500000, 0]);
    expect(r.applied).toHaveLength(1);
    expect(r.exclusive).toBe(true);
  });

  it("caps a sale at its maximum", () => {
    const sale = promo({ kind: "sale", discount: pct(50, 30000) });
    const r = applyPromotions([sale], [line({ qty: 2 }), line({ productId: "p2" })]);
    expect(r.discountCents).toBe(30000);
    expect(r.perLine.reduce((a, b) => a + b, 0)).toBe(30000);
  });

  it("a minimum order: nothing off until the bag reaches it", () => {
    const sale = promo({ kind: "sale", discount: pct(10), minOrderCents: 2000000 });
    expect(applyPromotions([sale], [line({ unitPriceCents: 1999900 })]).discountCents).toBe(0);
    expect(applyPromotions([sale], [line({ unitPriceCents: 1000000, qty: 2 })]).discountCents).toBe(200000);
  });

  it("older offer types do nothing", () => {
    for (const kind of ["tiered", "buy_x_get_y", "gift_with_purchase", "free_delivery"] as const) {
      const r = applyPromotions([promo({ kind, discount: pct(10) })], [line()]);
      expect(r.discountCents).toBe(0);
      expect(r.gift).toBeNull();
      expect(r.freeDelivery).toBe(false);
    }
    // An older flash sale still works like a sale.
    expect(applyPromotions([promo({ kind: "flash_sale", discount: pct(10) })], [line()]).discountCents).toBe(10000);
  });

  it("priority: each item gets only the highest-priority sale that covers it", () => {
    const brand = promo({
      kind: "sale",
      id: "a",
      priority: 10,
      discount: pct(20),
      scope: { ...everything, allProducts: false, products: ["p1"] },
    });
    const all = promo({ kind: "sale", id: "b", priority: 5, discount: pct(10) });
    // p1 gets the 20% only; the 10% reaches p2, which the first sale didn't cover.
    const r = applyPromotions([all, brand], [line(), line({ productId: "p2" })]);
    expect(r.perLine).toEqual([20000, 10000]);
    expect(r.applied.map((a) => a.id)).toEqual(["a", "b"]);
    // Swap the order: the 10% now comes first and covers both; the 20% gets nothing.
    const swapped = applyPromotions(
      [
        { ...brand, priority: 1 },
        { ...all, priority: 10 },
      ],
      [line(), line({ productId: "p2" })],
    );
    expect(swapped.perLine).toEqual([10000, 10000]);
    expect(swapped.applied.map((a) => a.id)).toEqual(["b"]);
    // A higher sale whose minimum isn't reached lets the next one apply.
    const min = applyPromotions([{ ...brand, minOrderCents: 99_000_000 }, all], [line()]);
    expect(min.applied.map((a) => a.id)).toEqual(["b"]);
    // "Can combine" only decides whether a discount code may be used too.
    expect(r.exclusive).toBe(true);
    expect(applyPromotions([{ ...brand, combinable: true }], [line()]).exclusive).toBe(false);
  });

  it("never takes more than a line is worth", () => {
    const fixed = promo({ kind: "sale", discount: { type: "fixed", value: 500000, maxCents: null } });
    expect(applyPromotions([fixed], [line({ qty: 2 })]).perLine).toEqual([200000]);
  });

  it("product pages show the highest-priority sale price, without minimum-order sales", () => {
    const sale = promo({ kind: "sale", discount: pct(10) });
    const top = promo({ kind: "sale", id: "f", priority: 5, discount: pct(25) });
    const base = { productId: "p1", brandId: "b1", categoryIds: ["c1"], unitPriceCents: 100000, onSale: false };
    expect(salePrice([sale, top], base)?.priceCents).toBe(75000);
    expect(salePrice([{ ...top, minOrderCents: 500000 }, sale], base)?.priceCents).toBe(90000);
    expect(salePrice([promo({ kind: "tiered" })], base)).toBeNull();
    expect(
      salePrice([{ ...sale, scope: { ...everything, excludeSaleItems: true } }], { ...base, onSale: true }),
    ).toBeNull();
  });
});
