import "server-only";
import { createElement } from "react";
import { trusted, type Types } from "mongoose";
import { BackInStock, PriceDrop } from "@/emails/alerts";
import { SITE_URL } from "@/emails/layout";
import { connectDb } from "@/lib/db/connect";
import { sendEmailSafe } from "@/lib/email/send";
import { Product, StockAlert } from "@/models";

type V = {
  _id: Types.ObjectId;
  name?: string | null;
  shade?: { name?: string | null } | null;
  size?: string | null;
  priceCents: number;
  stock: number;
  reserved: number;
  active: boolean;
};
const label = (v: V) => v.name || [v.shade?.name, v.size].filter(Boolean).join(" · ");

/** Emails everyone waiting for these variants, once each. */
export async function sendRestockAlerts(productId: string, variantIds: string[]) {
  await connectDb();
  const p = await Product.findById(productId).select("slug title brandName status variants").lean();
  if (!p || p.status !== "active") return;
  for (const vid of variantIds) {
    const v = (p.variants as unknown as V[]).find((x) => String(x._id) === vid);
    if (!v?.active || v.stock - v.reserved <= 0) continue;
    const alerts = await StockAlert.find({ kind: "restock", variantId: vid, notifiedAt: null }).limit(500).lean();
    for (const a of alerts) {
      const claimed = await StockAlert.updateOne({ _id: a._id, notifiedAt: null }, { notifiedAt: new Date() });
      if (!claimed.modifiedCount) continue;
      await sendEmailSafe({
        to: a.email,
        subject: `Back in stock: ${p.brandName} ${p.title}`,
        react: createElement(BackInStock, {
          title: p.title,
          brand: p.brandName,
          variant: label(v),
          url: `${SITE_URL}/p/${p.slug}`,
        }),
        from: "hello",
      });
    }
  }
}

/** Emails everyone whose watched price has just been beaten. */
export async function sendPriceDropAlerts(productId: string) {
  await connectDb();
  const p = await Product.findById(productId).select("slug title brandName status variants").lean();
  if (!p || p.status !== "active") return;
  for (const v of p.variants as unknown as V[]) {
    if (!v.active) continue;
    const alerts = await StockAlert.find({
      kind: "price",
      variantId: v._id,
      notifiedAt: null,
      priceCents: trusted({ $gt: v.priceCents }),
    })
      .limit(500)
      .lean();
    for (const a of alerts) {
      const claimed = await StockAlert.updateOne({ _id: a._id, notifiedAt: null }, { notifiedAt: new Date() });
      if (!claimed.modifiedCount) continue;
      await sendEmailSafe({
        to: a.email,
        subject: `Price drop: ${p.brandName} ${p.title}`,
        react: createElement(PriceDrop, {
          title: p.title,
          brand: p.brandName,
          variant: label(v),
          wasCents: a.priceCents ?? v.priceCents,
          nowCents: v.priceCents,
          url: `${SITE_URL}/p/${p.slug}`,
        }),
        from: "hello",
      });
    }
  }
}
