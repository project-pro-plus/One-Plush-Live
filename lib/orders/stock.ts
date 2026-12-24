import "server-only";
import mongoose, { trusted, type ClientSession, type Types } from "mongoose";
import { connectDb } from "@/lib/db/connect";
import { Coupon, CouponRedemption } from "@/models/Commerce";
import { Order } from "@/models/Order";
import { InventoryLog, Product, type InventoryLogDoc } from "@/models/Product";

/**
 * Stock movements for orders. Always inside a transaction: MongoDB aborts and retries
 * when two orders touch the same product at once, so the last item can't be sold twice.
 *
 * sell    — order is confirmed now (cash on delivery): stock goes down.
 * reserve — order waits for payment: stock is held, not yet gone.
 * commit  — a held order was paid: the hold becomes a sale.
 * release — a held order expired or was cancelled: the hold is lifted.
 * restock — sold goods came back (cancelled after payment, or returned).
 */
export type StockMove = "sell" | "reserve" | "commit" | "release" | "restock";

export class OutOfStockError extends Error {}

type Item = {
  product: Types.ObjectId;
  variantId: Types.ObjectId;
  sku: string;
  qty: number;
  availability?: "ready" | "preorder" | null;
};

/** Products whose stock changed. `shelfChanged`: sold out or came back. `low`: just reached their low-stock level. */
export type Touched = { slug: string; shelfChanged: boolean; low: string[] };

export async function moveStock(
  session: ClientSession,
  move: StockMove,
  items: Item[],
  orderId: Types.ObjectId,
): Promise<Touched[]> {
  const fromShelf = items.filter((i) => i.availability !== "preorder"); // pre-orders are bought in, not stocked
  if (!fromShelf.length) return [];
  const products = await Product.find({ _id: trusted({ $in: fromShelf.map((i) => i.product) }) }).session(session);
  const wasInStock = new Map(products.map((p) => [String(p._id), p.inStock]));
  const low = new Map<string, string[]>();
  const logs: Omit<InventoryLogDoc, "createdAt">[] = [];

  for (const item of fromShelf) {
    const v = products
      .find((p) => p._id.equals(item.product))
      ?.variants.find((x) => String((x as unknown as { _id: Types.ObjectId })._id) === String(item.variantId));
    if (!v) {
      if (move !== "sell" && move !== "reserve") continue; // product was deleted meanwhile
      throw new OutOfStockError(item.sku);
    }
    const free = v.stock - v.reserved;
    if ((move === "sell" || move === "reserve") && (!v.active || free < item.qty)) throw new OutOfStockError(item.sku);

    const base = { product: item.product, sku: item.sku, order: orderId };
    if (move === "sell") {
      logs.push({ ...base, reason: "sold", delta: -item.qty, before: v.stock, after: v.stock - item.qty });
      v.stock -= item.qty;
    } else if (move === "reserve") {
      logs.push({ ...base, reason: "reserved", delta: -item.qty, before: free, after: free - item.qty });
      v.reserved += item.qty;
    } else if (move === "commit") {
      const left = Math.max(0, v.stock - item.qty);
      logs.push({ ...base, reason: "sold", delta: left - v.stock, before: v.stock, after: left });
      v.stock = left;
      v.reserved = Math.max(0, v.reserved - item.qty);
    } else if (move === "restock") {
      logs.push({ ...base, reason: "returned", delta: item.qty, before: v.stock, after: v.stock + item.qty });
      v.stock += item.qty;
    } else {
      logs.push({ ...base, reason: "released", delta: item.qty, before: free, after: free + item.qty });
      v.reserved = Math.max(0, v.reserved - item.qty);
    }
    const left = v.stock - v.reserved;
    if ((move === "sell" || move === "reserve") && free > v.lowStockThreshold && left <= v.lowStockThreshold) {
      const slug = products.find((p) => p._id.equals(item.product))!.slug;
      low.set(slug, [...(low.get(slug) ?? []), `${item.sku}: ${left} left`]);
    }
  }

  for (const p of products) await p.save({ session }); // also refreshes the in-stock flag used by listings
  await InventoryLog.create(logs, { session, ordered: true });
  return products.map((p) => ({
    slug: p.slug,
    shelfChanged: wasInStock.get(String(p._id)) !== p.inStock,
    low: low.get(p.slug) ?? [],
  }));
}

/**
 * Cancels unpaid orders whose hold has run out and puts their stock (and coupon use)
 * back. Runs from /api/cron/release-stock and before each new order.
 */
export async function releaseExpiredOrders(
  now = new Date(),
  limit = 50,
): Promise<{ released: string[]; touched: Touched[] }> {
  const conn = await connectDb();
  const due = await Order.find({ status: "pending_payment", stockReservedUntil: trusted({ $lte: now }) })
    .sort({ stockReservedUntil: 1 })
    .limit(limit)
    .select("_id")
    .lean();
  const touched: Touched[] = [];
  const released: string[] = [];
  for (const { _id } of due) {
    try {
      const t = await conn.connection.transaction(async (session: mongoose.ClientSession) => {
        // Re-checked inside the transaction: it may have been paid a moment ago.
        const order = await Order.findOneAndUpdate(
          { _id, status: "pending_payment", stockReservedUntil: trusted({ $lte: now }) },
          {
            $set: { status: "cancelled", "payment.status": "cancelled" },
            $unset: { stockReservedUntil: 1 },
            $push: { statusHistory: { status: "cancelled", at: now, note: "Payment not received in time" } },
          },
          { session, returnDocument: "after" },
        );
        if (!order) return null;
        const moved = await moveStock(session, "release", order.items as unknown as Item[], order._id);
        const used = await CouponRedemption.findOneAndDelete({ order: order._id }, { session });
        if (used) await Coupon.updateOne({ _id: used.coupon }, { $inc: { usedCount: -1 } }, { session });
        return moved;
      });
      if (t) {
        released.push(String(_id));
        touched.push(...t);
      }
    } catch (err) {
      console.error("expired order not released", String(_id), err);
    }
  }
  return { released, touched };
}
