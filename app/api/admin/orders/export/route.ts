import { connection, type NextRequest } from "next/server";
import { trusted } from "mongoose";
import { requireStaff } from "@/lib/auth/guards";
import { csvResponse, toCsv } from "@/lib/admin/csv";
import { orderFilterOf, orderMatch } from "@/lib/admin/orders";
import { PRONTO_COLUMNS } from "@/lib/courier/pronto";
import { connectDb } from "@/lib/db/connect";
import { PAYMENT_LABEL, PAYMENT_STATUS_LABEL, STATUS_LABEL } from "@/lib/orders/status";
import { audit } from "@/lib/security/events";
import { errorResponse } from "@/lib/security/http";
import { requestInfo } from "@/lib/security/request";
import { Order } from "@/models/Order";

const rs = (c: number | null | undefined) => ((c ?? 0) / 100).toFixed(2);
const lk = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    dateStyle: "short",
    timeStyle: "short",
    hour12: false,
    timeZone: "Asia/Colombo",
  }).format(d);

/**
 * ?format=pronto → Pronto Lanka's bulk booking sheet (default: packed orders).
 * ?format=orders → every order matching the list's filters.
 * &ids=a,b → just those orders.
 */
export async function GET(req: NextRequest) {
  await connection(); // per request only: never run at build time
  try {
    const actor = await requireStaff("orders:view");
    await connectDb();
    const sp = req.nextUrl.searchParams;
    const format = sp.get("format") === "orders" ? "orders" : "pronto";
    const ids = (sp.get("ids") ?? "")
      .split(",")
      .filter((s) => /^[a-f0-9]{24}$/.test(s))
      .slice(0, 500);
    const filter = ids.length
      ? { _id: trusted({ $in: ids }) }
      : format === "pronto" && !sp.get("status")
        ? { status: "packed" }
        : orderMatch(orderFilterOf(Object.fromEntries(sp)));
    const orders = await Order.find(filter).sort({ placedAt: 1 }).limit(5000).lean();
    const day = new Date().toISOString().slice(0, 10);
    await audit(actor, `export.orders_${format}`, await requestInfo(), {
      type: "order",
      label: `${orders.length} orders`,
    });

    if (format === "pronto") {
      const rows = orders.map((o) => {
        const a = o.shippingAddress!;
        const cod = o.payment!.method === "cod" && o.payment!.status !== "paid" ? o.pricing!.totalCents : 0;
        const grams = o.items.reduce((n, i) => n + i.qty * 300, 0);
        return [
          o.orderNumber,
          `${a.firstName} ${a.lastName}`,
          a.phone,
          a.line1,
          a.line2 ?? "",
          a.city,
          a.district,
          a.postalCode ?? "",
          a.landmark ?? "",
          rs(cod),
          o.items.reduce((n, i) => n + i.qty, 0),
          (Math.max(grams, 500) / 1000).toFixed(1),
          "Cosmetics",
          o.customerNote ?? "",
        ];
      });
      return csvResponse(`pronto-${day}.csv`, toCsv([...PRONTO_COLUMNS], rows));
    }

    const rows = orders.map((o) => [
      o.orderNumber,
      o.invoice?.number ?? "",
      lk(o.placedAt),
      STATUS_LABEL[o.status],
      PAYMENT_LABEL[o.payment!.method],
      PAYMENT_STATUS_LABEL[o.payment!.status],
      o.payment!.payhereId ?? "",
      `${o.customer!.firstName} ${o.customer!.lastName}`,
      o.customer!.email,
      o.customer!.phone,
      o.shippingAddress!.city,
      o.shippingAddress!.district,
      o.items.reduce((n, i) => n + i.qty, 0),
      rs(o.pricing!.subtotalCents),
      rs(o.pricing!.discountCents),
      rs(o.pricing!.deliveryCents),
      rs(o.pricing!.codFeeCents),
      rs(o.pricing!.totalCents),
      rs(o.payment!.refundedCents),
      o.discounts
        .map((d) => d.code || d.label)
        .filter(Boolean)
        .join(" "),
      o.courier?.waybill ?? "",
      o.source,
      o.invoice?.printed ? "yes" : "no",
    ]);
    const header = [
      "order",
      "invoice",
      "placed",
      "status",
      "payment_method",
      "payment_status",
      "payhere_id",
      "customer",
      "email",
      "phone",
      "city",
      "district",
      "items",
      "subtotal",
      "discount",
      "delivery",
      "cod_fee",
      "total",
      "refunded",
      "codes",
      "waybill",
      "source",
      "printed",
    ];
    return csvResponse(`oneplush-orders-${day}.csv`, toCsv(header, rows));
  } catch (err) {
    return errorResponse(err);
  }
}
