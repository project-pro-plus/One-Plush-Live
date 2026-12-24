import { Types } from "mongoose";
import { describe, expect, it } from "vitest";
import { AuditLog, Order, Product } from "@/models";

const base = () => ({
  title: "Test",
  slug: "test",
  brand: new Types.ObjectId(),
  brandName: "Brand",
  primaryCategory: new Types.ObjectId(),
  status: "active",
});

describe("Product", () => {
  it("derives price-from, sale and stock flags from active variants", async () => {
    const p = new Product({
      ...base(),
      variants: [
        { sku: "a", priceCents: 990000, stock: 0 },
        { sku: "b", priceCents: 790000, compareAtCents: 890000, stock: 2, reserved: 2 },
        { sku: "c", priceCents: 100, stock: 9, active: false },
      ],
    });
    await p.validate();
    expect(p.priceFromCents).toBe(790000);
    expect(p.onSale).toBe(true);
    expect(p.inStock).toBe(false); // stock 2 − reserved 2
    expect(p.variants[0].isDefault).toBe(true);
    expect(p.publishedAt).toBeInstanceOf(Date);
  });

  it("refuses fractional money and products with no variants", async () => {
    await expect(
      new Product({ ...base(), variants: [{ sku: "a", priceCents: 12.5, stock: 1 }] }).validate(),
    ).rejects.toThrow(/cents/);
    await expect(new Product({ ...base(), variants: [] }).validate()).rejects.toThrow(/1–60 variants/);
  });
});

describe("Order", () => {
  it("rejects a malformed Sri Lankan phone number", async () => {
    const o = new Order({
      orderNumber: "OP-2026-000001",
      customer: { email: "a@b.lk", phone: "+94 77 123", firstName: "A", lastName: "B" },
      items: [],
      pricing: { subtotalCents: 0, totalCents: 0 },
      payment: { method: "payhere" },
    });
    const err = (await o.validate().catch((e: unknown) => e)) as { errors?: Record<string, unknown> };
    expect(err.errors?.["customer.phone"]).toBeDefined();
    expect(err.errors?.["items"]).toBeDefined();
  });
});

describe("AuditLog", () => {
  it("blocks updates and deletes", async () => {
    await expect(AuditLog.updateOne({}, { action: "x" }).exec()).rejects.toThrow(/cannot be changed/);
    await expect(AuditLog.deleteMany({}).exec()).rejects.toThrow(/cannot be changed/);
  });
});
