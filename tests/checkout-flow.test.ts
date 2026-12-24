import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Types } from "mongoose";
import { dropTestDb, openTestDb, testUri } from "./helpers/db";
import { applyCartOp, getCartView, getQuote, mergeGuestCart, type CartOwner } from "@/lib/cart/service";
import { placeOrder } from "@/lib/orders/place";
import { releaseExpiredOrders } from "@/lib/orders/stock";
import { getOrderByToken } from "@/lib/orders/view";
import { checkoutSchema, type CheckoutData } from "@/lib/validation/checkout";
import { changeWishlist, getWishlist } from "@/lib/wishlist";
import { Cart, Coupon, CouponRedemption, DeliveryZone, Promotion } from "@/models/Commerce";
import { Setting } from "@/models/Content";
import { Counter, Order } from "@/models/Order";
import { InventoryLog, Product } from "@/models/Product";
import { User } from "@/models/User";

// Concurrent: every test uses its own products, shoppers and codes; most of the time is network.
const suite = testUri ? describe.concurrent : describe.skip;
if (!testUri) console.warn("⚠ checkout tests SKIPPED — no MongoDB configured (use npm run test:db).");

const models = [
  Cart,
  Coupon,
  CouponRedemption,
  DeliveryZone,
  Promotion,
  Setting,
  Counter,
  Order,
  InventoryLog,
  Product,
  User,
];
beforeAll(async () => {
  if (!testUri) return;
  await openTestDb(models as never);
  await seedStore();
}, 120_000);
afterAll(() => (testUri ? dropTestDb() : undefined), 60_000);

let n = 0;
const guest = (): CartOwner => ({ guestId: `guest-${++n}` });

async function product(o: { stock?: number; price?: number; preorder?: boolean } = {}) {
  const id = ++n;
  const p = await Product.create({
    title: `Serum ${id}`,
    slug: `serum-${id}`,
    brand: new Types.ObjectId(),
    brandName: "Test Brand",
    primaryCategory: new Types.ObjectId(),
    categories: [],
    categoryPaths: ["skincare", "skincare/serums"],
    status: "active",
    availability: o.preorder ? "preorder" : "ready",
    variants: [{ sku: `SKU-${id}`, priceCents: o.price ?? 500000, stock: o.stock ?? 5, isDefault: true }],
  });
  return { id: p._id, variantId: String((p.variants[0] as unknown as { _id: unknown })._id), slug: p.slug };
}

const variant = async (id: Types.ObjectId) => {
  const p = await Product.findById(id).lean();
  return { stock: p!.variants[0].stock, reserved: p!.variants[0].reserved, inStock: p!.inStock };
};

let person = 0;
/** A filled-in checkout form; the total is what the server quotes, as the page would show. */
async function form(owner: CartOwner, o: Partial<CheckoutData> = {}): Promise<CheckoutData> {
  const payment = o.payment ?? "cod";
  const delivery = o.delivery ?? "standard";
  const district = o.district ?? "Colombo";
  const q = await getQuote(owner, { district, delivery, payment });
  person++;
  return checkoutSchema.parse({
    email: `shopper${person}@example.com`,
    phone: `077${String(1000000 + person)}`,
    firstName: "Nadee",
    lastName: "Perera",
    line1: "12 Flower Road",
    city: "Colombo 07",
    district,
    delivery,
    payment,
    acceptTerms: true,
    expectedTotalCents: q.totals?.totalCents ?? 0,
    checkoutKey: randomUUID(),
    ...o,
  });
}
const req = { ip: "203.0.113.9" };
const place = async (owner: CartOwner, o: Partial<CheckoutData> = {}) => placeOrder(owner, await form(owner, o), req);
const add = (owner: CartOwner, variantId: string, qty = 1) => applyCartOp(owner, { op: "add", variantId, qty });

async function seedStore() {
  await Promise.all([
    Setting.create({
      _id: "store",
      payments: {
        payhere: { enabled: true },
        cod: { enabled: true, maxOrderCents: 5000000, feeCents: 10000 },
        bankTransfer: { enabled: true, instructions: "Test Bank 0001" },
      },
      delivery: { freeThresholdCents: 1500000 },
      giftWrap: { enabled: true, feeCents: 25000 },
    }),
    DeliveryZone.create([
      {
        district: "Colombo",
        province: "Western",
        zone: "colombo",
        standard: { baseCents: 35000, perExtraKgCents: 10000 },
        express: { available: true, surchargeCents: 30000 },
      },
      {
        district: "Jaffna",
        province: "Northern",
        zone: "outstation",
        standard: { baseCents: 50000 },
        codAvailable: false,
      },
    ]),
  ]);
}

suite("bag and checkout", () => {
  it("limits quantities to stock and re-prices from the database", async () => {
    const p = await product({ stock: 3 });
    const o = guest();
    const v = await add(o, p.variantId, 9);
    expect(v.lines[0]).toMatchObject({ qty: 3, maxQty: 3, lineTotalCents: 1500000 });
    expect(v.notices[0]).toMatch(/Only 3 left/);
    await Product.updateOne({ _id: p.id }, { $set: { "variants.0.priceCents": 700000, "variants.0.stock": 2 } });
    expect(await getCartView(o)).toMatchObject({ subtotalCents: 1400000, count: 2 });
  });

  it("saves for later, restores, and keeps guests apart", async () => {
    const p = await product();
    const o = guest();
    await add(o, p.variantId, 2);
    let v = await applyCartOp(o, { op: "save", variantId: p.variantId });
    expect([v.lines.length, v.saved.length, v.subtotalCents]).toEqual([0, 1, 0]);
    v = await applyCartOp(o, { op: "restore", variantId: p.variantId });
    expect([v.lines.length, v.saved.length]).toEqual([1, 0]);
    expect((await getCartView(guest())).lines).toEqual([]);
  });

  it("doesn't lose changes made at the same moment in two tabs", async () => {
    const o = guest();
    const ps = await Promise.all([product(), product(), product()]);
    await Promise.all(ps.map((p) => add(o, p.variantId)));
    expect((await getCartView(o)).lines).toHaveLength(3);
  });

  it("merges a guest bag into the account on sign-in, without doubling", async () => {
    const [a, b] = await Promise.all([product(), product()]);
    const userId = String(new Types.ObjectId());
    const g = { guestId: `guest-${++n}` };
    await add({ userId }, a.variantId, 2);
    await add(g, a.variantId, 1);
    await add(g, b.variantId, 1);
    await mergeGuestCart(g.guestId, userId);
    const v = await getCartView({ userId });
    expect(v.lines.map((l) => l.qty).sort()).toEqual([1, 2]);
    expect((await getCartView(g)).lines).toEqual([]);
  });

  it("places a cash-on-delivery order: totals, stock, history, empty bag", async () => {
    const p = await product({ stock: 2 });
    const o = guest();
    await add(o, p.variantId, 2);
    await applyCartOp(o, { op: "gift", wrap: true, message: "Happy birthday" });
    const r = await place(o, { delivery: "express" });
    if (!r.ok) throw new Error(r.message);
    const order = (await getOrderByToken(r.token))!;
    // 10,000 goods + 350 delivery + 300 express + 250 wrap + 100 COD fee
    expect(order.pricing).toMatchObject({ subtotalCents: 1000000, deliveryCents: 65000, totalCents: 1100000 });
    expect(order).toMatchObject({ status: "processing", isGuest: true, giftMessage: "Happy birthday" });
    expect(order.orderNumber).toMatch(/^OP-\d{4}-\d{6}$/);
    expect(await variant(p.id)).toEqual({ stock: 0, reserved: 0, inStock: false });
    expect(await InventoryLog.findOne({ product: p.id }).lean()).toMatchObject({ reason: "sold", delta: -2, after: 0 });
    expect((await getCartView(o)).lines).toEqual([]);
  });

  it("applies running offers: sale line, free gift from stock, and records them on the order", async () => {
    const p = await product({ stock: 3, price: 1000000 });
    const gift = await product({ stock: 1, price: 150000 });
    const only = { allProducts: false, products: [p.id] };
    const day = 86_400_000;
    const [sale] = await Promotion.create([
      {
        name: "Test sale",
        kind: "sale",
        startsAt: new Date(Date.now() - day),
        endsAt: new Date(Date.now() + day),
        priority: 9,
        combinable: true,
        scope: only,
        discount: { type: "percent", value: 20 },
      },
      {
        name: "Test gift",
        kind: "gift_with_purchase",
        startsAt: new Date(Date.now() - day),
        priority: 1,
        combinable: true,
        scope: only,
        gift: { thresholdCents: 1500000, product: gift.id, variantId: new Types.ObjectId(gift.variantId) },
      },
      {
        name: "Not yet",
        kind: "sale",
        startsAt: new Date(Date.now() + day),
        scope: only,
        discount: { type: "percent", value: 50 },
      },
    ]);
    const o = guest();
    await add(o, p.variantId, 2);
    const view = await getCartView(o);
    expect(view.promotions).toEqual([{ label: "Test sale", amountCents: 400000 }]);
    expect(view.gift?.title).toBe("Serum " + gift.slug.split("-")[1]);
    const r = await place(o);
    if (!r.ok) throw new Error(r.message);
    const order = (await Order.findOne({ "items.variantId": new Types.ObjectId(p.variantId) }).lean())!;
    // 20,000 − 4,000 sale; 16,000 is over the free-delivery line; + 100 COD fee
    expect(order.pricing).toMatchObject({
      subtotalCents: 2000000,
      discountCents: 400000,
      deliveryCents: 0,
      totalCents: 1610000,
    });
    expect(order.items.find((i) => i.isGift)).toMatchObject({ unitPriceCents: 0, lineTotalCents: 0, qty: 1 });
    expect(order.discounts.map((d) => [d.kind, d.label, d.amountCents])).toEqual([
      ["promotion", "Test sale", 400000],
      ["promotion", "Test gift", 0],
    ]);
    expect(String(order.discounts[0].promotion)).toBe(String(sale._id));
    expect(await variant(gift.id)).toMatchObject({ stock: 0 });
    // Gift out of stock: the next bag gets no gift, and the order still goes through.
    const o2 = guest();
    await add(o2, p.variantId, 1);
    await Promotion.updateOne({ name: "Test gift" }, { $set: { "gift.thresholdCents": 0 } });
    expect((await getCartView(o2)).gift).toBeNull();
  });

  it("creates one order for a repeated submit", async () => {
    const p = await product();
    const o = guest();
    await add(o, p.variantId);
    const data = await form(o);
    const rs = await Promise.all([placeOrder(o, data, req), placeOrder(o, data, req)]);
    const later = await placeOrder(o, data, req);
    expect([...rs, later].map((r) => r.ok && r.token)).toEqual(Array(3).fill(later.ok && later.token));
    expect(await Order.countDocuments({ "customer.email": data.email })).toBe(1);
    expect((await variant(p.id)).stock).toBe(4);
  });

  it("never sells the last item twice", async () => {
    const p = await product({ stock: 1 });
    const shoppers = await Promise.all(
      [guest(), guest(), guest()].map(async (o) => {
        await add(o, p.variantId);
        return { o, data: await form(o) };
      }),
    );
    const rs = await Promise.all(shoppers.map((s) => placeOrder(s.o, s.data, req)));
    expect(rs.filter((r) => r.ok)).toHaveLength(1);
    expect((await variant(p.id)).stock).toBe(0);
    // The others keep their bag and are told, not charged.
    for (const r of rs) if (!r.ok) expect(r.code).toBe("changed");
  });

  it("refuses a total the shopper didn't see, and orders nothing", async () => {
    const p = await product();
    const o = guest();
    await add(o, p.variantId);
    const cheap = await place(o, { expectedTotalCents: 100 });
    expect(cheap).toMatchObject({ ok: false, code: "changed", quote: { totals: { totalCents: 545000 } } });
    const data = await form(o);
    await Product.updateOne({ _id: p.id }, { $set: { "variants.0.priceCents": 900000 } });
    expect(await placeOrder(o, data, req)).toMatchObject({ ok: false, code: "changed" });
    expect(await Order.countDocuments({ "customer.email": data.email })).toBe(0);
    expect((await variant(p.id)).stock).toBe(5);
  });

  it("applies payment rules: COD area and limit, pre-orders, PayHere not open", async () => {
    const o = guest();
    await add(o, (await product()).variantId);
    expect(await place(o, { district: "Jaffna" })).toMatchObject({ ok: false, code: "payment" });
    expect(await place(o, { payment: "payhere" })).toMatchObject({ ok: false, code: "payment" });
    expect(await place(o, { district: "Jaffna", delivery: "express" })).toMatchObject({ ok: false, code: "delivery" });
    const rich = guest();
    await add(rich, (await product({ price: 6000000 })).variantId);
    expect(await place(rich)).toMatchObject({ ok: false, code: "payment" });
    const pre = guest();
    await add(pre, (await product({ preorder: true, stock: 0 })).variantId);
    expect(await place(pre)).toMatchObject({ ok: false, code: "payment" });
    expect(await place(pre, { payment: "bank_transfer" })).toMatchObject({ ok: true });
  });

  it("holds stock for a bank transfer and gives it back when unpaid", async () => {
    await Coupon.create({ code: "HOLD5", type: "percent", value: 5 });
    const p = await product({ stock: 1 });
    const o = guest();
    await add(o, p.variantId);
    await applyCartOp(o, { op: "coupon", code: "HOLD5" });
    const r = await place(o, { payment: "bank_transfer" });
    if (!r.ok) throw new Error(r.message);
    expect(await variant(p.id)).toEqual({ stock: 1, reserved: 1, inStock: false });
    await expect(add(guest(), p.variantId)).rejects.toThrow(/sold out/);
    const id = new Types.ObjectId(r.orderId);
    await releaseExpiredOrders(new Date(Date.now() + 47 * 3600_000));
    expect((await Order.findById(id).lean())!.status).toBe("pending_payment");
    await releaseExpiredOrders(new Date(Date.now() + 49 * 3600_000));
    expect((await Order.findById(id).lean())!.status).toBe("cancelled");
    expect(await variant(p.id)).toEqual({ stock: 1, reserved: 0, inStock: true });
    expect((await Coupon.findOne({ code: "HOLD5" }).lean())!.usedCount).toBe(0);
  });

  it("enforces coupon limits, per customer and in total, even at the same moment", async () => {
    await Coupon.create([
      { code: "WELCOME10", type: "percent", value: 10, firstOrderOnly: true },
      { code: "ONLYONE", type: "fixed", value: 50000, usageLimit: 1 },
      { code: "MEMBERS", type: "percent", value: 10, registeredOnly: true },
      { code: "EXPIRED", type: "percent", value: 10, endsAt: new Date(Date.now() - 1000) },
    ]);
    const p = await product({ stock: 50 });
    const first = guest();
    await add(first, p.variantId);
    await expect(applyCartOp(first, { op: "coupon", code: "EXPIRED" })).rejects.toThrow(/isn’t valid/);
    await expect(applyCartOp(first, { op: "coupon", code: "NOPE" })).rejects.toThrow(/isn’t valid/);
    await expect(applyCartOp(first, { op: "coupon", code: "MEMBERS" })).rejects.toThrow(/members/);
    await applyCartOp(first, { op: "coupon", code: "WELCOME10" });
    const who = { email: "same@example.com", phone: "0771111111" };
    const r1 = await place(first, who);
    if (!r1.ok) throw new Error(r1.message);
    expect((await getOrderByToken(r1.token))!.pricing.discountCents).toBe(50000);

    const second = guest();
    await add(second, p.variantId);
    await applyCartOp(second, { op: "coupon", code: "WELCOME10" });
    const r2 = await place(second, who);
    expect(r2).toMatchObject({ ok: false, code: "coupon", quote: { cart: { coupon: null, discountCents: 0 } } });

    const racers = await Promise.all(
      [guest(), guest()].map(async (o) => {
        await add(o, p.variantId);
        await applyCartOp(o, { op: "coupon", code: "ONLYONE" });
        return { o, data: await form(o) };
      }),
    );
    const rs = await Promise.all(racers.map((x) => placeOrder(x.o, x.data, req)));
    expect(rs.filter((r) => r.ok)).toHaveLength(1);
    expect((await Coupon.findOne({ code: "ONLYONE" }).lean())!.usedCount).toBe(1);
  });

  it("opens an order only with its exact link", async () => {
    const o = guest();
    await add(o, (await product()).variantId);
    const r = await place(o);
    if (!r.ok) throw new Error(r.message);
    expect(await getOrderByToken(r.token)).not.toBeNull();
    for (const bad of [r.orderId, "", `${r.token.slice(0, -1)}${r.token.endsWith("A") ? "B" : "A"}`, '{"$ne":null}'])
      expect(await getOrderByToken(bad)).toBeNull();
    const raw = await Order.findById(r.orderId).lean();
    expect(JSON.stringify(raw)).not.toContain(r.token);
  });

  it("keeps a customer's address once, and their wishlist", async () => {
    const u = await User.create({ firstName: "A", lastName: "B", email: `u${++n}@example.com` });
    const owner = { userId: String(u._id) };
    const p = await product();
    for (let i = 0; i < 2; i++) {
      await add(owner, p.variantId);
      const r = await place(owner, { saveAddress: true, phone: "0779999999" });
      expect(r.ok).toBe(true);
    }
    const saved = (await User.findById(u._id).lean())!.addresses;
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ isDefault: true, province: "Western" });

    const q = await product();
    expect(await changeWishlist(owner.userId, "add", [p.slug])).toEqual([p.slug]);
    expect(await changeWishlist(owner.userId, "merge", [q.slug, p.slug, "missing"])).toEqual([p.slug, q.slug]);
    expect(await changeWishlist(owner.userId, "remove", [p.slug])).toEqual([q.slug]);
    expect(await getWishlist(owner.userId)).toEqual([q.slug]);
  });
});
