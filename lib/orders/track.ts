import "server-only";
import { safeEqual, sha256 } from "@/lib/auth/crypto";
import { connectDb } from "@/lib/db/connect";
import { toOrderView, type OrderView } from "@/lib/orders/view";
import { Order } from "@/models/Order";

/** What a guest sees: progress and the courier link, never the address or contact details. */
export type TrackView = Pick<OrderView, "orderNumber" | "placedAt" | "status" | "timeline" | "courier"> & {
  items: { title: string; qty: number }[];
  city: string;
};

const digits = (v: string) => v.replace(/\D/g, "").slice(-9); // 077 123 4567 = +94 77 123 4567

/** Finds an order by its number plus the email or phone used for it. */
export async function trackOrder(orderNumber: string, contact: string): Promise<TrackView | null> {
  await connectDb();
  const o = await Order.findOne({ orderNumber }).lean();
  const c = contact.trim().toLowerCase();
  let match = false;
  if (o) {
    const byEmail = c.includes("@") && safeEqual(sha256(c), sha256(o.customer!.email.toLowerCase()));
    const byPhone = !c.includes("@") && digits(c).length === 9 && safeEqual(digits(c), digits(o.customer!.phone ?? ""));
    match = byEmail || byPhone;
  }
  if (!o || !match) return null;
  const v = toOrderView(o as never);
  return {
    orderNumber: v.orderNumber,
    placedAt: v.placedAt,
    status: v.status,
    timeline: v.timeline,
    courier: v.courier,
    items: v.items.map((i) => ({ title: `${i.brandName} ${i.title}`.trim(), qty: i.qty })),
    city: `${v.shipTo.city}, ${v.shipTo.district}`,
  };
}
