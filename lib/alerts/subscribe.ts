import "server-only";
import { Types } from "mongoose";
import { connectDb } from "@/lib/db/connect";
import { StockAlert } from "@/models/Commerce";
import { Product } from "@/models/Product";

/**
 * "Email me when it's back" / "Tell me if the price drops". One alert per email, variant
 * and kind; signing up again simply re-arms it. The reply never says whether the email
 * was already on the list.
 */
export async function subscribeAlert(d: {
  variantId: string;
  kind: "restock" | "price";
  email: string;
  userId?: string;
}) {
  await connectDb();
  const p = await Product.findOne({ "variants._id": new Types.ObjectId(d.variantId), status: "active" })
    .select("variants._id variants.priceCents variants.stock variants.reserved variants.active")
    .lean();
  const v = p?.variants.find((x) => String((x as unknown as { _id: unknown })._id) === d.variantId);
  if (!p || !v?.active) return { ok: false as const, error: "This product isn’t available." };
  await StockAlert.updateOne(
    { email: d.email, variantId: new Types.ObjectId(d.variantId), kind: d.kind },
    {
      $set: { product: p._id, priceCents: v.priceCents, ...(d.userId ? { user: new Types.ObjectId(d.userId) } : {}) },
      $unset: { notifiedAt: 1 },
    },
    { upsert: true },
  );
  return {
    ok: true as const,
    message: d.kind === "restock" ? "We’ll email you as soon as it’s back." : "We’ll email you if the price drops.",
  };
}
