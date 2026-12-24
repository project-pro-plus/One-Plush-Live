import { describe, expect, it } from "vitest";
import { applyCoupon, computeTotals, deliveryCost, split, type CouponRule, type PriceLine } from "@/lib/cart/pricing";
import { DISTRICT_NAMES, PROVINCE_NAMES, provinceOf, townsOf } from "@/lib/config/geo";
import { cartOpSchema, checkoutSchema } from "@/lib/validation/checkout";
import { SL_DISTRICTS, SL_PROVINCES } from "@/models/_shared";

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
const rule = (o: Partial<CouponRule> = {}): CouponRule => ({
  type: "percent",
  value: 10,
  minOrderCents: 0,
  maxDiscountCents: null,
  scope: everything,
  ...o,
});

describe("coupons", () => {
  it("takes a percentage, capped", () => {
    expect(applyCoupon(rule(), [line({ qty: 3 })])).toMatchObject({ ok: true, discountCents: 30000 });
    expect(applyCoupon(rule({ maxDiscountCents: 12345 }), [line({ qty: 3 })])).toMatchObject({ discountCents: 12345 });
  });

  it("never takes off more than the goods cost", () => {
    expect(applyCoupon(rule({ type: "fixed", value: 999999 }), [line()])).toMatchObject({ discountCents: 100000 });
    expect(applyCoupon(rule({ value: 500 }), [line()])).toMatchObject({ discountCents: 100000 });
  });

  it("asks for the missing amount below the minimum", () => {
    expect(applyCoupon(rule({ minOrderCents: 150000 }), [line()])).toEqual({
      ok: false,
      reason: "min_order",
      shortByCents: 50000,
    });
  });

  it("only discounts what is in scope", () => {
    const lines = [line(), line({ productId: "p2", brandId: "b2", categoryIds: ["c2"], onSale: true })];
    const brand = applyCoupon(rule({ scope: { ...everything, allProducts: false, brands: ["b2"] } }), lines);
    expect(brand).toMatchObject({ discountCents: 10000, perLine: [0, 10000] });
    const noSale = applyCoupon(rule({ scope: { ...everything, excludeSaleItems: true } }), lines);
    expect(noSale).toMatchObject({ perLine: [10000, 0] });
    const none = applyCoupon(rule({ scope: { ...everything, excludeCategories: ["c1", "c2"] } }), lines);
    expect(none).toEqual({ ok: false, reason: "no_items" });
  });

  it("splits a discount so the parts add up to the cent", () => {
    for (const [amount, weights] of [
      [100, [50, 50, 50]],
      [99999, [3333, 100000, 7, 0]],
      [1, [5, 5]],
    ] as [number, number[]][]) {
      const parts = split(amount, weights);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(amount);
      parts.forEach((p, i) => expect(p).toBeLessThanOrEqual(weights[i]));
    }
  });
});

it("never splits out more than there is", () => {
  expect(split(100, [1, 1, 1])).toEqual([1, 1, 1]);
  expect(split(100, [0, 0])).toEqual([0, 0]);
});

describe("delivery", () => {
  const zone = {
    baseCents: 35000,
    baseWeightGrams: 1000,
    perExtraKgCents: 10000,
    express: { available: true, surchargeCents: 30000 },
  };
  it("charges the base rate, then each started extra kilogram", () => {
    expect(deliveryCost(zone, "standard", 1000, false)).toBe(35000);
    expect(deliveryCost(zone, "standard", 1001, false)).toBe(45000);
    expect(deliveryCost(zone, "standard", 3000, false)).toBe(55000);
  });
  it("is one flat fee per district when there is no charge per kilogram", () => {
    const flat = { ...zone, perExtraKgCents: 0 };
    expect(deliveryCost(flat, "standard", 300, false)).toBe(35000);
    expect(deliveryCost(flat, "standard", 12000, false)).toBe(35000);
  });
  it("still charges the express surcharge on free delivery", () => {
    expect(deliveryCost(zone, "standard", 5000, true)).toBe(0);
    expect(deliveryCost(zone, "express", 5000, true)).toBe(30000);
  });
  it("offers no express where the courier has none", () => {
    expect(deliveryCost({ ...zone, express: { available: false, surchargeCents: 0 } }, "express", 1, false)).toBeNull();
  });
});

describe("totals", () => {
  const base = {
    subtotalCents: 100000,
    discountCents: 10000,
    deliveryCents: 35000,
    giftWrapCents: 5000,
    codFeeCents: 2000,
    vatPercent: 0,
    pricesIncludeVat: true,
  };
  it("adds the COD fee only for cash on delivery", () => {
    expect(computeTotals({ ...base, payment: "cod" }).totalCents).toBe(132000);
    expect(computeTotals({ ...base, payment: "bank_transfer" }).totalCents).toBe(130000);
  });
  it("shows VAT inside the price, or adds it on top", () => {
    expect(computeTotals({ ...base, payment: null, vatPercent: 18 })).toMatchObject({
      taxCents: 19831,
      totalCents: 130000,
    });
    expect(computeTotals({ ...base, payment: null, vatPercent: 18, pricesIncludeVat: false })).toMatchObject({
      taxCents: 23400,
      totalCents: 153400,
    });
  });
});

describe("addresses", () => {
  it("covers exactly the provinces and districts the database accepts", () => {
    expect([...PROVINCE_NAMES].sort()).toEqual([...SL_PROVINCES].sort());
    expect([...DISTRICT_NAMES].sort()).toEqual([...SL_DISTRICTS].sort());
    expect(provinceOf("Kandy")).toBe("Central");
    expect(provinceOf("constructor")).toBeNull();
    for (const d of DISTRICT_NAMES) expect(townsOf(d).length).toBeGreaterThan(2);
  });
});

describe("input checks", () => {
  const good = {
    email: " Nadee@Example.com ",
    phone: "077 123 4567",
    firstName: "Nadee",
    lastName: "Perera",
    line1: "12 Flower  Road",
    city: "Colombo 07",
    district: "Colombo",
    delivery: "standard",
    payment: "cod",
    acceptTerms: true,
    expectedTotalCents: 1,
    checkoutKey: "6b0c1a1e-6b1f-4d7e-9a53-0a3b8d7c4c11",
  };
  it("cleans a good form", () => {
    expect(checkoutSchema.parse(good)).toMatchObject({
      email: "nadee@example.com",
      phone: "0771234567",
      line1: "12 Flower Road",
      note: "",
    });
  });
  it.each([
    ["phone", "12345"],
    ["district", "Atlantis"],
    ["postalCode", "123"],
    ["line1", "   "],
    ["acceptTerms", false],
    ["payment", "free"],
    ["checkoutKey", "1"],
    ["expectedTotalCents", { $gt: 0 }],
  ])("refuses a bad %s", (field, value) => {
    expect(checkoutSchema.safeParse({ ...good, [field]: value }).success).toBe(false);
  });
  it("refuses extra fields such as a client-side price", () => {
    expect(checkoutSchema.safeParse({ ...good, totalCents: 1 }).success).toBe(false);
    const op = { op: "add", variantId: "a".repeat(24), qty: 1 };
    expect(cartOpSchema.safeParse(op).success).toBe(true);
    expect(cartOpSchema.safeParse({ ...op, priceCents: 1 }).success).toBe(false);
    expect(cartOpSchema.safeParse({ ...op, qty: -1 }).success).toBe(false);
    expect(cartOpSchema.safeParse({ ...op, variantId: { $ne: null } }).success).toBe(false);
  });
});
