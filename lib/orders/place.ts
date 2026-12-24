import "server-only";
import { trusted, Types, type ClientSession } from "mongoose";
import { deriveToken, sha256 } from "@/lib/auth/crypto";
import { checkCoupon, type CouponIdentity } from "@/lib/cart/coupons";
import {
  deliveryOptions,
  findCart,
  findZone,
  getQuote,
  paymentOptions,
  priceCart,
  totalsFor,
  type CartOwner,
} from "@/lib/cart/service";
import type { Quote } from "@/lib/cart/types";
import { provinceOf } from "@/lib/config/geo";
import { connectDb } from "@/lib/db/connect";
import { moveStock, OutOfStockError, releaseExpiredOrders, type Touched } from "@/lib/orders/stock";
import type { RequestInfo } from "@/lib/security/request";
import type { CheckoutData } from "@/lib/validation/checkout";
import { Cart, Coupon, CouponRedemption } from "@/models/Commerce";
import { nextNumber, Order, type OrderDoc } from "@/models/Order";
import { Product } from "@/models/Product";
import { User } from "@/models/User";

/** How long stock is held for a bank transfer before the order is cancelled. */
export const BANK_TRANSFER_HOLD_HOURS = 48;
/** … and for an online payment. A payment that arrives later is still accepted (lib/orders/lifecycle.ts). */
export const PAYHERE_HOLD_MINUTES = 60;

export type PlaceResult =
  | { ok: true; orderId: string; token: string; isNew: boolean; touched: Touched[]; expired: string[] }
  | {
      ok: false;
      /** `changed`: something moved since the page was loaded — the fresh quote is attached. */
      code: "empty" | "changed" | "coupon" | "delivery" | "payment";
      message: string;
      quote?: Quote;
    };

/** Stops the transaction with an answer for the shopper (nothing is saved). */
class Stop extends Error {
  constructor(
    readonly code: "changed" | "coupon",
    message: string,
  ) {
    super(message);
  }
}

type DeliveryAddress = Omit<NonNullable<OrderDoc["shippingAddress"]>, "isDefault">;

const CHANGED =
  "Something in your bag has just changed, so nothing was ordered. Please check your summary and try again.";

/**
 * Places an order. Every amount is worked out here from the database; the browser only
 * says which address, delivery and payment were chosen. Stock, order, coupon use and
 * emptying the bag happen in ONE transaction: either all of it is saved or none of it.
 */
export async function placeOrder(
  owner: CartOwner | null,
  data: CheckoutData,
  req: Pick<RequestInfo, "ip">,
  now = new Date(),
): Promise<PlaceResult> {
  const conn = await connectDb();
  const token = deriveToken("order-view", data.checkoutKey);

  // A double click, a retry after a lost connection, or "back" then submit: same order.
  const again = await Order.findOne({ checkoutKey: data.checkoutKey }).select("_id").lean();
  if (again) return { ok: true, orderId: String(again._id), token, isNew: false, touched: [], expired: [] };

  const userId = owner && "userId" in owner ? owner.userId : null;
  const expired = await releaseExpiredOrders(now);
  const choice = { district: data.district, delivery: data.delivery, payment: data.payment };
  const refuse = async (code: Exclude<PlaceResult, { ok: true }>["code"], message: string): Promise<PlaceResult> => ({
    ok: false,
    code,
    message,
    quote: await getQuote(owner, choice),
  });

  const cart = await findCart(owner);
  if (!cart?.items.length) return { ok: false, code: "empty", message: "Your bag is empty." };

  const who: CouponIdentity = { userId, email: data.email, phone: data.phone };
  const priced = await priceCart(cart, who);
  if (!priced.lines.length) return refuse("empty", "Nothing in your bag is available right now.");
  if (priced.lines.length !== cart.items.length || priced.lines.some((l) => l.shortened))
    return refuse("changed", CHANGED);
  if (priced.couponProblem) {
    // Drop the code so the next attempt shows, and charges, the total without it.
    await Cart.updateOne({ _id: cart._id }, { $unset: { couponCode: 1 }, $inc: { __v: 1 } });
    return refuse("coupon", `${priced.couponProblem} We’ve removed it — please check your new total.`);
  }

  const zone = await findZone(data.district);
  const delivery = zone && deliveryOptions(priced, zone).find((d) => d.method === data.delivery);
  if (!zone || !delivery) return refuse("delivery", "That delivery option isn’t available for your district.");
  const pay = paymentOptions(priced, zone, delivery.costCents).find((p) => p.method === data.payment);
  if (!pay?.available)
    return refuse("payment", pay ? `${pay.label}: ${pay.note}` : "Please choose another way to pay.");

  const totals = totalsFor(priced, delivery.costCents, data.payment);
  if (totals.totalCents !== data.expectedTotalCents) return refuse("changed", CHANGED);

  const confirmed = data.payment === "cod";
  const address: DeliveryAddress = {
    firstName: data.firstName,
    lastName: data.lastName,
    phone: data.phone,
    line1: data.line1,
    line2: data.line2 || undefined,
    city: data.city,
    district: data.district as DeliveryAddress["district"],
    province: provinceOf(data.district) as DeliveryAddress["province"],
    postalCode: data.postalCode || undefined,
    landmark: data.landmark || undefined,
  };
  const perLine = priced.perLine;
  const items = priced.lines.map((l, i) => ({
    product: l.product._id,
    variantId: l.variant._id,
    sku: l.variant.sku,
    title: l.product.title,
    brandName: l.product.brandName,
    variantName: l.view.variant ?? undefined,
    slug: l.product.slug,
    categoryPath: [...l.product.categoryPaths].sort((a, b) => b.length - a.length)[0],
    image: l.variant.image ?? l.product.images?.[0],
    unitPriceCents: l.price.unitPriceCents,
    compareAtCents: l.view.compareAtCents ?? undefined,
    qty: l.price.qty,
    lineDiscountCents: perLine[i],
    lineTotalCents: l.view.lineTotalCents - perLine[i],
    availability: l.product.availability,
    preOrderEtaDays: l.view.preOrderEtaDays ?? undefined,
    isGift: false,
  }));
  // Gift with purchase: a free line, taken from stock like any other.
  const g = priced.gift;
  if (g)
    items.push({
      product: g.product._id,
      variantId: g.variant._id,
      sku: g.variant.sku,
      title: g.product.title,
      brandName: g.product.brandName,
      variantName: g.view.variant ?? undefined,
      slug: g.product.slug,
      categoryPath: [...g.product.categoryPaths].sort((a, b) => b.length - a.length)[0],
      image: g.variant.image ?? g.product.images?.[0],
      unitPriceCents: 0,
      compareAtCents: g.variant.priceCents,
      qty: 1,
      lineDiscountCents: 0,
      lineTotalCents: 0,
      availability: g.product.availability,
      preOrderEtaDays: undefined,
      isGift: true,
    });

  const orderId = new Types.ObjectId();
  const year = Number(new Intl.DateTimeFormat("en", { year: "numeric", timeZone: "Asia/Colombo" }).format(now));
  const orderNumber = await nextNumber("OP", year); // outside the transaction: a gap is fine, a queue isn't
  let touched: Touched[] = [];

  try {
    await conn.connection.transaction(async (session: ClientSession) => {
      touched = [];
      // 1. Empty the bag — only the exact version that was priced above.
      const emptied = await Cart.updateOne(
        { _id: cart._id, __v: cart.__v },
        { $set: { items: [], giftWrap: false, giftMessage: "" }, $unset: { couponCode: 1 }, $inc: { __v: 1 } },
        { session },
      );
      if (emptied.modifiedCount !== 1) throw new Stop("changed", CHANGED);

      // 2. Prices and status haven't moved since.
      const fresh = await Product.find({ _id: trusted({ $in: items.map((i) => i.product) }), status: "active" })
        .select("variants._id variants.priceCents variants.active")
        .session(session)
        .lean();
      const priceNow = new Map(
        fresh.flatMap((p) =>
          p.variants.map((v) => [String((v as unknown as { _id: Types.ObjectId })._id), v] as const),
        ),
      );
      for (const i of items) {
        if (i.isGift) continue;
        const v = priceNow.get(String(i.variantId));
        if (!v?.active || v.priceCents !== i.unitPriceCents) throw new Stop("changed", CHANGED);
      }

      // 3. Stock: sold now, or held while we wait for the money.
      touched = await moveStock(session, confirmed ? "sell" : "reserve", items, orderId);

      // 4. Coupon: count the use first (this makes simultaneous uses queue up), then check the limits.
      if (priced.coupon) {
        await Coupon.updateOne({ _id: priced.coupon.id }, { $inc: { usedCount: 1 } }, { session });
        await assertCouponStillFree(priced.coupon.id, who, session);
        await CouponRedemption.create(
          [
            {
              coupon: priced.coupon.id,
              user: userId ?? undefined,
              email: data.email,
              order: orderId,
              discountCents: totals.discountCents,
            },
          ],
          { session },
        );
      }

      // 5. The order itself.
      await Order.create(
        [
          {
            _id: orderId,
            orderNumber,
            user: userId,
            customer: { email: data.email, phone: data.phone, firstName: data.firstName, lastName: data.lastName },
            accessTokenHash: sha256(token),
            checkoutKey: data.checkoutKey,
            items,
            pricing: {
              subtotalCents: totals.subtotalCents,
              discountCents: totals.discountCents,
              deliveryCents: totals.deliveryCents,
              codFeeCents: totals.codFeeCents,
              giftWrapCents: totals.giftWrapCents,
              taxCents: totals.taxCents,
              totalCents: totals.totalCents,
            },
            discounts: [
              ...priced.promos.applied
                .filter((a) => a.amountCents > 0 || a.kind === "gift_with_purchase" || a.kind === "free_delivery")
                .map((a) => ({
                  kind: "promotion" as const,
                  promotion: new Types.ObjectId(a.id),
                  label: a.label,
                  amountCents: a.amountCents,
                })),
              ...(priced.coupon
                ? [
                    {
                      kind: "coupon" as const,
                      code: priced.coupon.code,
                      coupon: priced.coupon.id,
                      label: priced.coupon.label,
                      amountCents: priced.couponCents,
                    },
                  ]
                : []),
            ],
            shippingAddress: address,
            delivery: { method: data.delivery, zone: zone._id, district: zone.district, estimatedDays: delivery.eta },
            giftWrap: priced.view.giftWrap,
            giftMessage: priced.view.giftWrap ? priced.view.giftMessage : undefined,
            customerNote: data.note || undefined,
            payment: { method: data.payment, status: data.payment === "bank_transfer" ? "awaiting_slip" : "pending" },
            status: confirmed ? "processing" : "pending_payment",
            statusHistory: [{ status: confirmed ? "processing" : "pending_payment", at: now, note: "Order placed" }],
            stockReservedUntil: confirmed
              ? undefined
              : new Date(
                  now.getTime() +
                    (data.payment === "payhere" ? PAYHERE_HOLD_MINUTES * 60_000 : BANK_TRANSFER_HOLD_HOURS * 3600_000),
                ),
            source: "web",
            ip: req.ip,
            placedAt: now,
          },
        ],
        { session },
      );
    });
  } catch (err) {
    if (err instanceof OutOfStockError) return refuse("changed", CHANGED);
    if (err instanceof Stop || (err as { code?: number }).code === 11000) {
      // The same checkout may have just gone through in a parallel request.
      const twin = await Order.findOne({ checkoutKey: data.checkoutKey }).select("_id").lean();
      if (twin) return { ok: true, orderId: String(twin._id), token, isNew: false, touched: [], expired: [] };
      if (err instanceof Stop) return refuse(err.code, err.message);
    }
    throw err;
  }

  if (userId && data.saveAddress) await saveAddress(userId, address);
  return {
    ok: true,
    orderId: String(orderId),
    token,
    isNew: true,
    touched: [...expired.touched, ...touched],
    expired: expired.released,
  };
}

async function assertCouponStillFree(id: Types.ObjectId, who: CouponIdentity, session: ClientSession) {
  const c = await Coupon.findById(id).session(session).lean();
  if (!c?.active || (c.usageLimit != null && c.usedCount > c.usageLimit))
    throw new Stop(
      "changed",
      "That code has just been fully claimed, so nothing was ordered. Please check your new total.",
    );
  // Per-customer and first-order rules, seen from inside the transaction. The scope and
  // minimum were checked a moment ago on the same bag, so an "any order" line is enough here.
  const r = await checkCoupon(c.code, [], who, { session, skipBag: true });
  if (!r.ok) throw new Stop("changed", `${r.message} Nothing was ordered — please check your new total.`);
}

/** Adds the address to the customer's book, unless it is already there or the book is full. */
async function saveAddress(userId: string, address: DeliveryAddress) {
  try {
    const user = await User.findById(userId).select("addresses");
    if (!user || user.addresses.length >= 10) return;
    const key = (a: Record<string, unknown>) =>
      [a.firstName, a.lastName, a.phone, a.line1, a.line2, a.city, a.district]
        .map((v) => String(v ?? "").toLowerCase())
        .join("|");
    if (user.addresses.some((a) => key(a as unknown as Record<string, unknown>) === key({ ...address }))) return;
    user.addresses.push({ ...address, isDefault: user.addresses.length === 0 } as (typeof user.addresses)[number]);
    await user.save();
  } catch (err) {
    console.error("address not saved", err); // the order is already placed; don't fail it over this
  }
}
