import "server-only";
import type { ClientSession, HydratedDocument, Types } from "mongoose";
import { connectDb } from "@/lib/db/connect";
import { moveStock, OutOfStockError, type Touched } from "@/lib/orders/stock";
import { NEXT_STATUS, STATUS_LABEL, STOCK_SOLD, type OrderStatus } from "@/lib/orders/status";
import { HttpError } from "@/lib/security/http";
import { Coupon, CouponRedemption } from "@/models/Commerce";
import { nextNumber, Order, type OrderDoc } from "@/models/Order";

/** Every change of an order after it was placed. Stock always moves in the same transaction. */
type Doc = HydratedDocument<OrderDoc>;
type StockItems = Parameters<typeof moveStock>[2];

const year = (d: Date) =>
  Number(new Intl.DateTimeFormat("en", { year: "numeric", timeZone: "Asia/Colombo" }).format(d));

function step(o: Doc, status: OrderStatus, by: string | null | undefined, note?: string, notified = false) {
  o.status = status;
  o.statusHistory.push({
    status,
    at: new Date(),
    by: (by ?? undefined) as unknown as Types.ObjectId,
    note,
    notifiedCustomer: notified,
  });
}

/**
 * The money is in. Held stock becomes sold. If the hold had already ended (paid late), the
 * stock is taken again when there is any; `shortfall` tells staff when there isn't.
 */
export async function settlePaid(
  session: ClientSession,
  o: Doc,
  opts: { note: string; by?: string | null; payhereId?: string },
): Promise<{ touched: Touched[]; shortfall: boolean }> {
  const now = new Date();
  const items = o.items as unknown as StockItems;
  let touched: Touched[] = [];
  let shortfall = false;
  if (o.status === "pending_payment") touched = await moveStock(session, "commit", items, o._id);
  else if (!STOCK_SOLD.includes(o.status)) {
    try {
      touched = await moveStock(session, "sell", items, o._id);
    } catch (err) {
      if (!(err instanceof OutOfStockError)) throw err;
      shortfall = true;
      o.notes.push({ body: "Paid after the stock hold ended, and the stock is gone.", internal: true });
    }
  }
  o.payment!.status = "paid";
  o.payment!.paidAt = now;
  if (opts.payhereId) o.payment!.payhereId = opts.payhereId;
  o.set("stockReservedUntil", undefined);
  if (!o.invoice?.number) o.set("invoice.number", await nextNumber("INV", year(now)));
  step(o, "paid", opts.by, opts.note, true);
  await o.save({ session });
  return { touched, shortfall };
}

/** Puts the goods back and frees the coupon use. */
export async function undoSale(session: ClientSession, o: Doc): Promise<Touched[]> {
  const items = o.items as unknown as StockItems;
  const touched =
    o.status === "pending_payment"
      ? await moveStock(session, "release", items, o._id)
      : STOCK_SOLD.includes(o.status)
        ? await moveStock(session, "restock", items, o._id)
        : [];
  const used = await CouponRedemption.findOneAndDelete({ order: o._id }, { session });
  if (used) await Coupon.updateOne({ _id: used.coupon }, { $inc: { usedCount: -1 } }, { session });
  return touched;
}

async function change<T>(orderId: string, fn: (o: Doc, session: ClientSession) => Promise<T>): Promise<T> {
  const conn = await connectDb();
  return conn.connection.transaction(async (session: ClientSession) => {
    const o = await Order.findById(orderId).session(session);
    if (!o) throw new HttpError(404, "That order no longer exists.");
    return fn(o, session);
  });
}

export type StatusChange = {
  to: OrderStatus;
  by: string | null;
  note?: string;
  waybill?: string;
  trackingUrl?: string;
  /** Returned goods that can be sold again. */
  restock?: boolean;
  notified?: boolean;
};

export function changeStatus(orderId: string, c: StatusChange): Promise<{ touched: Touched[] }> {
  return change(orderId, async (o, session) => {
    if (!NEXT_STATUS[o.status].includes(c.to))
      throw new HttpError(409, `An order that is “${STATUS_LABEL[o.status]}” can’t become “${STATUS_LABEL[c.to]}”.`);
    let touched: Touched[] = [];
    if (c.to === "cancelled") {
      touched = await undoSale(session, o);
      // Money already received stays on record until it is refunded.
      if (["pending", "awaiting_slip", "failed"].includes(o.payment!.status)) o.payment!.status = "cancelled";
      o.set("stockReservedUntil", undefined);
    }
    if (c.to === "returned" && c.restock)
      touched = await moveStock(session, "restock", o.items as unknown as StockItems, o._id);
    if (c.to === "handed_to_courier") {
      if (c.waybill) o.set("courier.waybill", c.waybill);
      if (c.trackingUrl) o.set("courier.trackingUrl", c.trackingUrl);
      o.set("courier.handedAt", new Date());
    }
    if (c.to === "delivered") o.set("courier.deliveredAt", new Date());
    step(o, c.to, c.by, c.note, c.notified);
    await o.save({ session });
    return { touched };
  });
}

/** Bank transfer arrived, or cash handed over by the courier. */
export function confirmPayment(orderId: string, by: string): Promise<{ touched: Touched[]; method: string }> {
  return change(orderId, async (o, session) => {
    const method = o.payment!.method;
    if (o.payment!.status === "paid") throw new HttpError(409, "This order is already marked as paid.");
    if (method === "payhere") throw new HttpError(409, "Online payments are confirmed by PayHere, not by hand.");
    if (method === "cod") {
      if (!STOCK_SOLD.includes(o.status)) throw new HttpError(409, "This order isn’t active.");
      o.payment!.status = "paid";
      o.payment!.paidAt = new Date();
      o.payment!.codCollectedAt = new Date();
      await o.save({ session });
      return { touched: [], method };
    }
    if (!["pending_payment", "cancelled"].includes(o.status))
      throw new HttpError(409, "This order isn’t waiting for payment.");
    if (o.payment!.bankSlip?.key) o.set("payment.bankSlip.approvedBy", by);
    const r = await settlePaid(session, o, { note: "Bank transfer received", by });
    if (r.shortfall) throw new HttpError(409, "Some of these items are out of stock now. Restock them first.");
    return { touched: r.touched, method };
  });
}

/** Records money given back (the refund itself is made in PayHere or at the bank). */
export function recordRefund(orderId: string, c: { amountCents: number; note: string; by: string }) {
  return change(orderId, async (o, session) => {
    const pay = o.payment!;
    if (!["paid", "partially_refunded", "chargeback"].includes(pay.status))
      throw new HttpError(409, "Only paid orders can be refunded.");
    const total = (pay.refundedCents ?? 0) + c.amountCents;
    if (total > o.pricing!.totalCents) throw new HttpError(400, "That is more than the customer paid.");
    const full = total === o.pricing!.totalCents;
    pay.refundedCents = total;
    pay.status = full ? "refunded" : "partially_refunded";
    o.notes.push({ body: `Refund recorded: ${c.note}`, internal: true, by: c.by as unknown as Types.ObjectId });
    if (full && ["delivered", "returned", "cancelled"].includes(o.status))
      step(o, "refunded", c.by, "Refunded in full", true);
    await o.save({ session });
    return { full, orderNumber: o.orderNumber };
  });
}

/** An invoice number is given once, when the invoice is first needed. */
export async function ensureInvoiceNumber(orderId: Types.ObjectId | string): Promise<string> {
  const o = await Order.findById(orderId).select("invoice.number").lean();
  if (o?.invoice?.number) return o.invoice.number;
  const number = await nextNumber("INV", year(new Date()));
  const saved = await Order.findOneAndUpdate(
    { _id: orderId, "invoice.number": null },
    { $set: { "invoice.number": number } },
    { returnDocument: "after" },
  )
    .select("invoice.number")
    .lean();
  return saved?.invoice?.number ?? (await Order.findById(orderId).select("invoice.number").lean())!.invoice!.number!;
}
