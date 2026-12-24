import { createHash, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { dropTestDb, openTestDb, testUri } from "./helpers/db";

const sent: { kind: string; id: string }[] = [];
const alerts: string[] = [];
vi.mock("@/lib/orders/emails", () => ({
  sendOrderPlaced: async (id: string) => void sent.push({ kind: "placed", id }),
  sendPaymentFailed: async (id: string) => void sent.push({ kind: "failed", id }),
}));
vi.mock("@/lib/admin/notify", () => ({ notifyStaff: async (n: { title: string }) => void alerts.push(n.title) }));

process.env.PAYHERE_MERCHANT_ID = "1211149";
process.env.PAYHERE_MERCHANT_SECRET = "test-merchant-secret";

const { amountCents, amountText, checkoutHash, notificationSignature } = await import("@/lib/payments/payhere");
const { handleNotification } = await import("@/lib/payments/notify");
const { changeStatus, confirmPayment, recordRefund } = await import("@/lib/orders/lifecycle");
const { releaseExpiredOrders } = await import("@/lib/orders/stock");
const { Counter, Order, Payment } = await import("@/models/Order");
const { Coupon, CouponRedemption } = await import("@/models/Commerce");
const { InventoryLog, Product } = await import("@/models/Product");
const { RateLimitHit } = await import("@/models/System");

const md5 = (s: string) => createHash("md5").update(s).digest("hex").toUpperCase();

describe("PayHere signatures", () => {
  it("writes amounts with two decimals and no commas", () => {
    expect([1250000, 5, 100, 99999999].map(amountText)).toEqual(["12500.00", "0.05", "1.00", "999999.99"]);
    expect(["12500.00", "12500", "0.5", "1,250.00", "-1", "abc", ""].map(amountCents)).toEqual([
      1250000,
      1250000,
      50,
      null,
      null,
      null,
      null,
    ]);
  });
  it("matches the formulas in PayHere’s documentation", () => {
    const c = { merchantId: "1211149", secret: "s3cret" };
    expect(checkoutHash(c, "OP-2026-000001", "12500.00")).toBe(
      md5("1211149" + "OP-2026-000001" + "12500.00" + "LKR" + md5("s3cret")),
    );
    const n = {
      merchant_id: "1211149",
      order_id: "OP-2026-000001",
      payhere_amount: "12500.00",
      payhere_currency: "LKR",
      status_code: "2",
    };
    expect(notificationSignature("s3cret", n)).toBe(
      md5("1211149" + "OP-2026-000001" + "12500.00" + "LKR" + "2" + md5("s3cret")),
    );
  });
});

const suite = testUri ? describe : describe.skip;
suite("PayHere notifications", () => {
  beforeAll(
    () => openTestDb([Counter, Order, Payment, Coupon, CouponRedemption, InventoryLog, Product, RateLimitHit] as never),
    120_000,
  );
  afterAll(() => dropTestDb(), 60_000);

  let n = 0;
  async function order(o: { method?: "payhere" | "bank_transfer" | "cod"; stock?: number; heldFor?: number } = {}) {
    const id = ++n;
    const p = await Product.create({
      title: `Serum ${id}`,
      slug: `serum-${id}`,
      brand: new Types.ObjectId(),
      brandName: "Test",
      primaryCategory: new Types.ObjectId(),
      status: "active",
      variants: [{ sku: `P-${id}`, priceCents: 500000, stock: o.stock ?? 5, reserved: 2, isDefault: true }],
    });
    const doc = await Order.create({
      orderNumber: `OP-TEST-${id}`,
      customer: { email: "a@example.lk", phone: "0771234567", firstName: "Amaya", lastName: "Silva" },
      checkoutKey: randomUUID(),
      accessTokenHash: randomUUID(),
      items: [
        {
          product: p._id,
          variantId: (p.variants[0] as unknown as { _id: Types.ObjectId })._id,
          sku: `P-${id}`,
          title: p.title,
          unitPriceCents: 500000,
          qty: 2,
          lineTotalCents: 1000000,
        },
      ],
      pricing: { subtotalCents: 1000000, totalCents: 1035000, deliveryCents: 35000 },
      shippingAddress: {
        firstName: "Amaya",
        lastName: "Silva",
        phone: "0771234567",
        line1: "1 Galle Road",
        city: "Colombo 03",
        district: "Colombo",
        province: "Western",
      },
      payment: { method: o.method ?? "payhere", status: o.method === "bank_transfer" ? "awaiting_slip" : "pending" },
      status: "pending_payment",
      stockReservedUntil: new Date(Date.now() + (o.heldFor ?? 3600_000)),
    });
    return { id: String(doc._id), number: doc.orderNumber, product: p._id };
  }
  const message = (orderNumber: string, o: Record<string, string> = {}) => {
    const m: Record<string, string> = {
      merchant_id: "1211149",
      order_id: orderNumber,
      payment_id: String(320000000 + ++n),
      payhere_amount: "10350.00",
      payhere_currency: "LKR",
      status_code: "2",
      method: "VISA",
      card_no: "************4564",
      ...o,
    };
    return { ...m, md5sig: o.md5sig ?? notificationSignature("test-merchant-secret", m as never) } as Record<
      string,
      string
    >;
  };
  const send = async (m: Record<string, string>) => {
    const r = await handleNotification(m, "203.0.113.9");
    await r.followUp?.();
    return r.status;
  };
  const stock = async (id: Types.ObjectId) => {
    const v = (await Product.findById(id).lean())!.variants[0];
    return [v.stock, v.reserved];
  };
  const get = async (id: string) => (await Order.findById(id).lean())!;

  it("marks the order paid once, sells the held stock and gives it an invoice number", async () => {
    const o = await order();
    const m = message(o.number);
    expect(await Promise.all([send(m), send(m)])).toEqual(expect.arrayContaining(["ok", "duplicate"]));
    expect(await send(m)).toBe("duplicate");
    const saved = await get(o.id);
    expect(saved).toMatchObject({ status: "paid", payment: { status: "paid", payhereId: m.payment_id } });
    expect(saved.invoice?.number).toMatch(/^INV-\d{4}-\d{6}$/);
    expect(saved.stockReservedUntil).toBeUndefined();
    expect(await stock(o.product)).toEqual([3, 0]);
    expect(sent.filter((s) => s.id === o.id)).toEqual([{ kind: "placed", id: o.id }]);
    expect(await Payment.countDocuments({ orderNumber: o.number })).toBe(1);
  });

  it("ignores forged messages, another merchant’s id, and a wrong amount or currency", async () => {
    const o = await order();
    expect(await send(message(o.number, { md5sig: "0".repeat(32) }))).toBe("invalid");
    const cheap = message(o.number, { payhere_amount: "1.00" });
    expect(await send({ ...cheap, payhere_amount: "10350.00" })).toBe("invalid"); // signature no longer fits
    expect(await send(message(o.number, { merchant_id: "9999999" }))).toBe("invalid");
    expect(await send(cheap)).toBe("mismatch");
    expect(await send(message(o.number, { payhere_currency: "USD" }))).toBe("mismatch");
    expect(await send(message("OP-NOPE-1"))).toBe("unknown_order");
    expect(await get(o.id)).toMatchObject({ status: "pending_payment", payment: { status: "pending" } });
    expect(await stock(o.product)).toEqual([5, 2]);
  });

  it("keeps the order open after a declined card, then accepts the next try", async () => {
    const o = await order();
    expect(await send(message(o.number, { status_code: "-2" }))).toBe("ok");
    expect(await get(o.id)).toMatchObject({ status: "pending_payment", payment: { status: "failed" } });
    expect(sent.some((s) => s.kind === "failed" && s.id === o.id)).toBe(true);
    expect(await send(message(o.number))).toBe("ok");
    expect(await send(message(o.number, { status_code: "-1" }))).toBe("ok"); // arrives late: changes nothing
    expect(await get(o.id)).toMatchObject({ status: "paid", payment: { status: "paid" } });
  });

  it("accepts a payment after the hold ended, and tells staff when the stock is gone", async () => {
    const [ok, gone] = [await order({ heldFor: -1000 }), await order({ heldFor: -1000, stock: 2 })];
    await releaseExpiredOrders();
    expect((await get(ok.id)).status).toBe("cancelled");
    await Product.updateOne({ _id: gone.product }, { "variants.0.stock": 0 });
    expect(await send(message(ok.number))).toBe("ok");
    expect(await stock(ok.product)).toEqual([3, 0]);
    expect(await send(message(gone.number))).toBe("ok");
    expect((await get(gone.id)).payment?.status).toBe("paid");
    expect(alerts.some((a) => a.includes(gone.number) && a.includes("out of stock"))).toBe(true);
  });

  it("flags a second payment and a chargeback without touching the order", async () => {
    const o = await order();
    await send(message(o.number));
    await send(message(o.number));
    expect(alerts.some((a) => a.includes(o.number) && a.includes("twice"))).toBe(true);
    await send(message(o.number, { status_code: "-3" }));
    expect(await get(o.id)).toMatchObject({ status: "paid", payment: { status: "chargeback" } });
  });

  it("follows the allowed steps, puts stock back on cancel, and never refunds more than was paid", async () => {
    const o = await order({ method: "bank_transfer" });
    const by = String(new Types.ObjectId());
    await expect(changeStatus(o.id, { to: "delivered", by })).rejects.toThrow(/can’t become/);
    await confirmPayment(o.id, by);
    await expect(confirmPayment(o.id, by)).rejects.toThrow(/already/);
    expect(await stock(o.product)).toEqual([3, 0]);
    await expect(recordRefund(o.id, { amountCents: 1035001, note: "x", by })).rejects.toThrow(/more than/);
    await recordRefund(o.id, { amountCents: 35000, note: "Delivery fee", by });
    expect((await get(o.id)).payment?.status).toBe("partially_refunded");
    await changeStatus(o.id, { to: "cancelled", by });
    expect(await stock(o.product)).toEqual([5, 0]);
    await recordRefund(o.id, { amountCents: 1000000, note: "Rest", by });
    expect(await get(o.id)).toMatchObject({
      status: "refunded",
      payment: { status: "refunded", refundedCents: 1035000 },
    });
    const online = await order();
    await expect(confirmPayment(online.id, by)).rejects.toThrow(/confirmed by PayHere/);
  });
});
