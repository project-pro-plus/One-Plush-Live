import "server-only";
import { Types } from "mongoose";
import { connectDb } from "@/lib/db/connect";
import { toOrderView, type OrderView } from "@/lib/orders/view";
import { Order, type OrderDoc } from "@/models/Order";
import { User } from "@/models/User";

/**
 * A customer's orders: those placed while signed in, plus orders placed with the same
 * (verified) email before they had an account, or entered by staff. Every query goes
 * through this filter, so one customer can never open another's order.
 */
async function ownerFilter(userId: string) {
  await connectDb();
  const u = await User.findById(userId).select("email emailVerified").lean();
  if (!u) return null;
  const mine: Record<string, unknown>[] = [{ user: new Types.ObjectId(userId) }];
  if (u.emailVerified) mine.push({ user: null, "customer.email": u.email });
  return { $or: mine }; // $or is allowed by sanitizeFilter; its parts are still sanitised
}

export type OrderRow = {
  orderNumber: string;
  placedAt: string;
  status: OrderDoc["status"];
  totalCents: number;
  items: number;
  firstItem: string;
};

export async function listCustomerOrders(
  userId: string,
  page = 1,
  per = 10,
): Promise<{ rows: OrderRow[]; total: number }> {
  const f = await ownerFilter(userId);
  if (!f) return { rows: [], total: 0 };
  const [list, total] = await Promise.all([
    Order.find(f)
      .sort({ placedAt: -1 })
      .skip((page - 1) * per)
      .limit(per)
      .select("orderNumber placedAt status pricing.totalCents items.title items.qty items.isGift")
      .lean(),
    Order.countDocuments(f),
  ]);
  return {
    total,
    rows: list.map((o) => ({
      orderNumber: o.orderNumber,
      placedAt: o.placedAt.toISOString(),
      status: o.status,
      totalCents: o.pricing!.totalCents,
      items: o.items.filter((i) => !i.isGift).reduce((s, i) => s + i.qty, 0),
      firstItem: o.items[0]?.title ?? "",
    })),
  };
}

export async function getCustomerOrder(userId: string, orderNumber: string): Promise<OrderView | null> {
  if (!/^OP-\d{4}-\d{6}$/.test(orderNumber)) return null;
  const f = await ownerFilter(userId);
  if (!f) return null;
  const o = await Order.findOne({ ...f, orderNumber }).lean();
  return o ? toOrderView(o as never) : null;
}

/** Products this customer has received: a review from them is a verified purchase. */
export async function purchasedProduct(userId: string, productId: string): Promise<Types.ObjectId | null> {
  const f = await ownerFilter(userId);
  if (!f) return null;
  const o = await Order.findOne({ ...f, status: "delivered", "items.product": new Types.ObjectId(productId) })
    .select("_id")
    .lean();
  return o?._id ?? null;
}
