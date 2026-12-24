import "server-only";
import { trusted, Types } from "mongoose";
import { TZ } from "@/lib/admin/stats";
import { CONFIRMED, PAYMENT_LABEL } from "@/lib/orders/status";
import { Order } from "@/models/Order";
import { Product } from "@/models/Product";

/** Sales reports from confirmed orders (paid, or COD being prepared and onwards). Money in cents. */
export type Period = { from: Date; to: Date };
export type Table = { title: string; head: string[]; rows: (string | number)[][]; money: number[] };

const OFFSET = 330 * 60_000;
/** "2026-12-01" → that day's start in Sri Lanka; `to` is exclusive (the day after). */
export function periodOf(from: string, to: string): Period {
  const ok = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
  const today = new Date(Date.now() + OFFSET).toISOString().slice(0, 10);
  const f = ok(from) ? from : new Date(Date.now() + OFFSET - 29 * 86_400_000).toISOString().slice(0, 10);
  const t = ok(to) ? to : today;
  const start = new Date(`${f}T00:00:00+05:30`);
  const end = new Date(+new Date(`${t}T00:00:00+05:30`) + 86_400_000);
  return end > start && +end - +start <= 731 * 86_400_000
    ? { from: start, to: end }
    : { from: new Date(+end - 30 * 86_400_000), to: end };
}

const match = (p: Period) => ({ $match: { status: { $in: CONFIRMED }, placedAt: { $gte: p.from, $lt: p.to } } });

export async function summary(p: Period) {
  const [s] = await Order.aggregate<{
    orders: number;
    revenue: number;
    goods: number;
    discount: number;
    delivery: number;
    cod: number;
    wrap: number;
    tax: number;
    units: number;
  }>([
    match(p),
    {
      $group: {
        _id: null,
        orders: { $sum: 1 },
        revenue: { $sum: "$pricing.totalCents" },
        goods: { $sum: "$pricing.subtotalCents" },
        discount: { $sum: "$pricing.discountCents" },
        delivery: { $sum: "$pricing.deliveryCents" },
        cod: { $sum: "$pricing.codFeeCents" },
        wrap: { $sum: "$pricing.giftWrapCents" },
        tax: { $sum: "$pricing.taxCents" },
        units: { $sum: { $sum: "$items.qty" } },
      },
    },
  ]);
  return s ?? { orders: 0, revenue: 0, goods: 0, discount: 0, delivery: 0, cod: 0, wrap: 0, tax: 0, units: 0 };
}

export async function salesOverTime(p: Period): Promise<Table> {
  const monthly = +p.to - +p.from > 92 * 86_400_000;
  const rows = await Order.aggregate<{ _id: string; orders: number; revenue: number; discount: number }>([
    match(p),
    {
      $group: {
        _id: { $dateToString: { date: "$placedAt", format: monthly ? "%Y-%m" : "%Y-%m-%d", timezone: TZ } },
        orders: { $sum: 1 },
        revenue: { $sum: "$pricing.totalCents" },
        discount: { $sum: "$pricing.discountCents" },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  return {
    title: monthly ? "Sales by month" : "Sales by day",
    head: [monthly ? "Month" : "Day", "Orders", "Revenue", "Discounts"],
    rows: rows.map((r) => [r._id, r.orders, r.revenue, r.discount]),
    money: [2, 3],
  };
}

/** By product, with profit from today's cost prices (set on each product). */
export async function byProduct(p: Period): Promise<Table> {
  const rows = await Order.aggregate<{
    _id: { product: Types.ObjectId; variant: Types.ObjectId };
    title: string;
    brand: string;
    variant: string;
    sku: string;
    units: number;
    revenue: number;
  }>([
    match(p),
    { $unwind: "$items" },
    { $match: { "items.isGift": { $ne: true } } },
    {
      $group: {
        _id: { product: "$items.product", variant: "$items.variantId" },
        title: { $first: "$items.title" },
        brand: { $first: "$items.brandName" },
        variant: { $first: "$items.variantName" },
        sku: { $first: "$items.sku" },
        units: { $sum: "$items.qty" },
        revenue: { $sum: "$items.lineTotalCents" },
      },
    },
    { $sort: { revenue: -1 } },
    { $limit: 500 },
  ]);
  const products = await Product.find({ _id: trusted({ $in: [...new Set(rows.map((r) => String(r._id.product)))] }) })
    .select("+variants.costCents variants._id")
    .lean();
  const cost = new Map<string, number | null>();
  for (const pr of products)
    for (const v of pr.variants as unknown as { _id: Types.ObjectId; costCents?: number | null }[])
      cost.set(String(v._id), v.costCents ?? null);
  return {
    title: "By product",
    head: ["Product", "SKU", "Units", "Revenue", "Cost", "Profit"],
    rows: rows.map((r) => {
      const c = cost.get(String(r._id.variant));
      const total = c == null ? "" : c * r.units;
      return [
        `${r.brand ?? ""} ${r.title}${r.variant ? ` · ${r.variant}` : ""}`.trim(),
        r.sku,
        r.units,
        r.revenue,
        total,
        total === "" ? "" : r.revenue - total,
      ];
    }),
    money: [3, 4, 5],
  };
}

async function groupItems(p: Period, key: unknown, title: string, label: string): Promise<Table> {
  const rows = await Order.aggregate<{ _id: string | null; units: number; revenue: number; orders: number }>([
    match(p),
    { $unwind: "$items" },
    { $match: { "items.isGift": { $ne: true } } },
    {
      $group: {
        _id: key,
        units: { $sum: "$items.qty" },
        revenue: { $sum: "$items.lineTotalCents" },
        o: { $addToSet: "$_id" },
      },
    },
    { $project: { units: 1, revenue: 1, orders: { $size: "$o" } } },
    { $sort: { revenue: -1 } },
  ]);
  return {
    title,
    head: [label, "Orders", "Units", "Revenue"],
    rows: rows.map((r) => [r._id || "—", r.orders, r.units, r.revenue]),
    money: [3],
  };
}
export const byBrand = (p: Period) => groupItems(p, "$items.brandName", "By brand", "Brand");
export const byCategory = (p: Period) =>
  groupItems(
    p,
    { $arrayElemAt: [{ $split: [{ $ifNull: ["$items.categoryPath", ""] }, "/"] }, 0] },
    "By category",
    "Category",
  );

async function groupOrders(
  p: Period,
  key: string,
  title: string,
  label: string,
  name: (k: string) => string = (k) => k,
): Promise<Table> {
  const rows = await Order.aggregate<{ _id: string | null; orders: number; revenue: number }>([
    match(p),
    { $group: { _id: key, orders: { $sum: 1 }, revenue: { $sum: "$pricing.totalCents" } } },
    { $sort: { revenue: -1 } },
  ]);
  return {
    title,
    head: [label, "Orders", "Revenue"],
    rows: rows.map((r) => [r._id ? name(r._id) : "—", r.orders, r.revenue]),
    money: [2],
  };
}
export const byPayment = (p: Period) =>
  groupOrders(
    p,
    "$payment.method",
    "By payment method",
    "Payment",
    (k) => PAYMENT_LABEL[k as keyof typeof PAYMENT_LABEL] ?? k,
  );
export const byDistrict = (p: Period) => groupOrders(p, "$shippingAddress.district", "By district", "District");

export async function discountUsage(p: Period): Promise<Table> {
  const rows = await Order.aggregate<{ _id: { kind: string; name: string }; orders: number; amount: number }>([
    match(p),
    { $unwind: "$discounts" },
    {
      $group: {
        _id: { kind: "$discounts.kind", name: { $ifNull: ["$discounts.code", "$discounts.label"] } },
        orders: { $sum: 1 },
        amount: { $sum: "$discounts.amountCents" },
      },
    },
    { $sort: { amount: -1 } },
  ]);
  return {
    title: "Discounts used",
    head: ["Offer or code", "Type", "Orders", "Discount given"],
    rows: rows.map((r) => [r._id.name ?? "—", r._id.kind === "coupon" ? "Code" : "Offer", r.orders, r.amount]),
    money: [3],
  };
}

export async function taxSummary(p: Period): Promise<Table> {
  const rows = await Order.aggregate<{ _id: string; taxable: number; tax: number; orders: number }>([
    match(p),
    {
      $group: {
        _id: { $dateToString: { date: "$placedAt", format: "%Y-%m", timezone: TZ } },
        orders: { $sum: 1 },
        taxable: { $sum: "$pricing.totalCents" },
        tax: { $sum: "$pricing.taxCents" },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  return {
    title: "Tax summary",
    head: ["Month", "Orders", "Sales incl. tax", "VAT"],
    rows: rows.map((r) => [r._id, r.orders, r.taxable, r.tax]),
    money: [2, 3],
  };
}

/** What's on the shelf now: units, at cost and at selling price. */
export async function stockValuation(): Promise<Table> {
  const list = await Product.find({ status: trusted({ $ne: "archived" }) })
    .select(
      "title brandName +variants.costCents variants.sku variants.name variants.stock variants.priceCents variants.active",
    )
    .lean();
  const rows: (string | number)[][] = [];
  for (const pr of list)
    for (const v of pr.variants as unknown as {
      sku: string;
      name?: string;
      stock: number;
      priceCents: number;
      costCents?: number | null;
      active: boolean;
    }[]) {
      if (!v.stock) continue;
      rows.push([
        `${pr.brandName} ${pr.title}${v.name ? ` · ${v.name}` : ""}`,
        v.sku,
        v.stock,
        v.costCents == null ? "" : v.costCents * v.stock,
        v.priceCents * v.stock,
      ]);
    }
  rows.sort((a, b) => Number(b[4]) - Number(a[4]));
  return {
    title: "Stock value",
    head: ["Product", "SKU", "In stock", "At cost", "At selling price"],
    rows,
    money: [3, 4],
  };
}

export const REPORTS = {
  time: salesOverTime,
  product: byProduct,
  brand: byBrand,
  category: byCategory,
  payment: byPayment,
  district: byDistrict,
  discounts: discountUsage,
  tax: taxSummary,
  stock: () => stockValuation(),
} as const;
export type ReportKey = keyof typeof REPORTS;
