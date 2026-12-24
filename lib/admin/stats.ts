import "server-only";
import { trusted } from "mongoose";
import { CONFIRMED } from "@/lib/orders/status";
import { Order, Product, Review } from "@/models";

export const TZ = "Asia/Colombo";
const DAY = 86_400_000;
const OFFSET = 330 * 60_000; // Sri Lanka is UTC+5:30 all year

/** Midnight in Sri Lanka, `daysAgo` days back, as a UTC Date. */
export function lkMidnight(daysAgo = 0, from = Date.now()): Date {
  const local = from + OFFSET;
  return new Date(local - (local % DAY) - OFFSET - daysAgo * DAY);
}
export const lkDay = (d: Date) => new Date(+d + OFFSET).toISOString().slice(0, 10);

const sold = { status: trusted({ $in: CONFIRMED }) };

export type DayPoint = { day: string; revenueCents: number; orders: number };

/** Confirmed sales per Sri Lanka day (every day present, zeros included). */
export async function salesByDay(from: Date, to: Date): Promise<DayPoint[]> {
  const rows = await Order.aggregate<{ _id: string; revenue: number; orders: number }>([
    { $match: { ...sold, placedAt: { $gte: from, $lt: to } } },
    {
      $group: {
        _id: { $dateToString: { date: "$placedAt", format: "%Y-%m-%d", timezone: TZ } },
        revenue: { $sum: "$pricing.totalCents" },
        orders: { $sum: 1 },
      },
    },
  ]);
  const by = new Map(rows.map((r) => [r._id, r]));
  const out: DayPoint[] = [];
  for (let t = +from; t < +to; t += DAY) {
    const day = lkDay(new Date(t));
    const r = by.get(day);
    out.push({ day, revenueCents: r?.revenue ?? 0, orders: r?.orders ?? 0 });
  }
  return out;
}

export async function dashboardStats() {
  const today = lkMidnight(0);
  const d30 = lkMidnight(29);
  const d60 = lkMidnight(59);
  const [days, prev, byStatus, top, low, pendingReviews, awaiting, recent] = await Promise.all([
    salesByDay(d30, new Date(+today + DAY)),
    Order.aggregate<{ revenue: number; orders: number }>([
      { $match: { ...sold, placedAt: { $gte: d60, $lt: d30 } } },
      { $group: { _id: null, revenue: { $sum: "$pricing.totalCents" }, orders: { $sum: 1 } } },
    ]),
    Order.aggregate<{ _id: string; n: number }>([
      { $match: { placedAt: { $gte: d30 } } },
      { $group: { _id: "$status", n: { $sum: 1 } } },
    ]),
    Order.aggregate<{ _id: string; title: string; brand: string; qty: number; revenue: number }>([
      { $match: { ...sold, placedAt: { $gte: d30 } } },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.slug",
          title: { $first: "$items.title" },
          brand: { $first: "$items.brandName" },
          qty: { $sum: "$items.qty" },
          revenue: { $sum: "$items.lineTotalCents" },
        },
      },
      { $sort: { qty: -1, revenue: -1 } },
      { $limit: 8 },
    ]),
    Product.aggregate<{ _id: unknown; title: string; sku: string; available: number }>([
      { $match: { status: "active", availability: "ready" } },
      { $unwind: "$variants" },
      { $match: { "variants.active": true } },
      {
        $project: {
          title: 1,
          sku: "$variants.sku",
          available: { $subtract: ["$variants.stock", "$variants.reserved"] },
          threshold: "$variants.lowStockThreshold",
        },
      },
      { $match: { $expr: { $lte: ["$available", "$threshold"] } } },
      { $sort: { available: 1 } },
      { $limit: 8 },
    ]),
    Review.countDocuments({ status: "pending" }),
    Order.countDocuments({ status: "pending_payment", "payment.method": trusted({ $in: ["bank_transfer", "cod"] }) }),
    Order.find()
      .sort({ placedAt: -1 })
      .limit(8)
      .select("orderNumber customer.firstName customer.lastName pricing.totalCents status payment.method placedAt")
      .lean(),
  ]);
  const todayPoint = days.at(-1)!;
  const revenue = days.reduce((n, d) => n + d.revenueCents, 0);
  const orders = days.reduce((n, d) => n + d.orders, 0);
  return {
    days,
    today: todayPoint,
    revenue,
    orders,
    aov: orders ? Math.round(revenue / orders) : 0,
    prevRevenue: prev[0]?.revenue ?? 0,
    prevOrders: prev[0]?.orders ?? 0,
    byStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.n])) as Record<string, number>,
    top,
    low,
    pendingReviews,
    awaiting,
    recent,
  };
}
