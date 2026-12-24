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

describe("automatic offers", () => {
  it("a category sale takes its percentage off only those lines", () => {
    const sale = promo({
      kind: "flash_sale",
      discount: { type: "percent", value: 25, maxCents: null },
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
    const sale = promo({ kind: "sale", discount: { type: "percent", value: 50, maxCents: 30000 } });
    const r = applyPromotions([sale], [line({ qty: 2 }), line({ productId: "p2" })]);
    expect(r.discountCents).toBe(30000);
    expect(r.perLine.reduce((a, b) => a + b, 0)).toBe(30000);
  });

  it("spend Rs. 20,000, save 10% — only once the threshold is met", () => {
    const tier = promo({ kind: "tiered", tiers: [{ minSubtotalCents: 2000000, percent: 10 }] });
    expect(applyPromotions([tier], [line({ unitPriceCents: 1999900 })]).discountCents).toBe(0);
    expect(applyPromotions([tier], [line({ unitPriceCents: 1000000, qty: 2 })]).discountCents).toBe(200000);
  });

  it("buy 2 get 1 free gives the cheapest unit in each group", () => {
    const b = promo({ kind: "buy_x_get_y", buyXGetY: { buyQty: 2, getQty: 1, getPercentOff: 100 } });
    const r = applyPromotions(
      [b],
      [line({ unitPriceCents: 300000, qty: 2 }), line({ productId: "p2", unitPriceCents: 100000, qty: 1 })],
    );
    expect(r.perLine).toEqual([0, 100000]);
    // Five units → one group of three; the remaining two don't make a group.
    expect(applyPromotions([b], [line({ qty: 5 })]).discountCents).toBe(100000);
  });

  it("gift with purchase over the threshold", () => {
    const gwp = promo({
      kind: "gift_with_purchase",
      combinable: true,
      gift: { thresholdCents: 2500000, productId: "g", variantId: "gv" },
    });
    expect(applyPromotions([gwp], [line({ unitPriceCents: 2400000 })]).gift).toBeNull();
    expect(applyPromotions([gwp], [line({ unitPriceCents: 2600000 })]).gift).toMatchObject({
      productId: "g",
      variantId: "gv",
    });
  });

  it("stacking: a non-combinable offer blocks the rest; combinable ones stack", () => {
    const big = promo({
      kind: "sale",
      id: "a",
      priority: 10,
      discount: { type: "percent", value: 20, maxCents: null },
    });
    const tier = promo({
      kind: "tiered",
      id: "b",
      priority: 5,
      combinable: true,
      tiers: [{ minSubtotalCents: 0, percent: 10 }],
    });
    const gift = promo({
      kind: "gift_with_purchase",
      id: "c",
      priority: 1,
      combinable: true,
      gift: { thresholdCents: 0, productId: "g", variantId: "gv" },
    });
    const alone = applyPromotions([big, tier, gift], [line()]);
    expect(alone.applied.map((a) => a.id)).toEqual(["a"]);
    const stacked = applyPromotions([{ ...big, combinable: true }, tier, gift], [line()]);
    // 20% of 1,000.00 = 200.00, then 10% of the 800.00 left = 80.00.
    expect(stacked.discountCents).toBe(28000);
    expect(stacked.gift).not.toBeNull();
    expect(stacked.exclusive).toBe(false);
  });

  it("never takes more than a line is worth", () => {
    const fixed = promo({ kind: "sale", discount: { type: "fixed", value: 500000, maxCents: null } });
    expect(applyPromotions([fixed], [line({ qty: 2 })]).perLine).toEqual([200000]);
  });

  it("product pages show the best sale price", () => {
    const sale = promo({ kind: "sale", discount: { type: "percent", value: 10, maxCents: null } });
    const flash = promo({
      kind: "flash_sale",
      id: "f",
      priority: 5,
      discount: { type: "percent", value: 25, maxCents: null },
    });
    const base = { productId: "p1", brandId: "b1", categoryIds: ["c1"], unitPriceCents: 100000, onSale: false };
    expect(salePrice([sale, flash], base)?.priceCents).toBe(75000);
    expect(salePrice([promo({ kind: "tiered", tiers: [] })], base)).toBeNull();
    expect(
      salePrice([{ ...sale, scope: { ...everything, excludeSaleItems: true } }], { ...base, onSale: true }),
    ).toBeNull();
  });
});
