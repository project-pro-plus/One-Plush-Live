import "server-only";
import { trusted } from "mongoose";
import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from "@/models/Order";

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export type OrderFilter = {
  q: string;
  status: string;
  pay: string;
  payStatus: string;
  district: string;
  from: string;
  to: string;
  printed: string;
  source: string;
};

export const orderFilterOf = (sp: Record<string, string | string[] | undefined>): OrderFilter => {
  const one = (k: string) => {
    const v = sp[k];
    return ((Array.isArray(v) ? v[0] : v) ?? "").slice(0, 80);
  };
  return {
    q: one("q"),
    status: one("status"),
    pay: one("pay"),
    payStatus: one("payStatus"),
    district: one("district"),
    from: one("from"),
    to: one("to"),
    printed: one("printed"),
    source: one("source"),
  };
};

/** Days are Sri Lanka days: "2026-12-22" means 00:00–24:00 in Colombo. */
const lkDate = (d: string, end = false) =>
  /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T${end ? "23:59:59.999" : "00:00:00"}+05:30`) : null;

export function orderMatch(f: OrderFilter): Record<string, unknown> {
  const m: Record<string, unknown> = {};
  if (f.status === "open") m.status = trusted({ $in: ["paid", "processing", "packed"] });
  else if ((ORDER_STATUSES as readonly string[]).includes(f.status)) m.status = f.status;
  if ((PAYMENT_METHODS as readonly string[]).includes(f.pay)) m["payment.method"] = f.pay;
  if ((PAYMENT_STATUSES as readonly string[]).includes(f.payStatus)) m["payment.status"] = f.payStatus;
  if (f.district) m["shippingAddress.district"] = f.district;
  if (["web", "manual", "whatsapp", "phone"].includes(f.source)) m.source = f.source;
  if (f.printed === "no") m["invoice.printed"] = trusted({ $ne: true });
  if (f.printed === "yes") m["invoice.printed"] = true;
  const from = lkDate(f.from);
  const to = lkDate(f.to, true);
  if (from || to) m.placedAt = trusted({ ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) });
  const q = f.q.trim();
  if (q) {
    const rx = trusted({ $regex: esc(q), $options: "i" });
    const digits = q.replace(/\D/g, "");
    m.$or = [
      { orderNumber: rx },
      { "invoice.number": rx },
      { "customer.email": rx },
      { "customer.firstName": rx },
      { "customer.lastName": rx },
      { "courier.waybill": rx },
      ...(digits.length >= 6 ? [{ "customer.phone": trusted({ $regex: esc(digits.slice(-9)) }) }] : []),
    ];
  }
  return m;
}
