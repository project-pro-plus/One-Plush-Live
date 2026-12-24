import "server-only";
import { Types } from "mongoose";
import { connectDb } from "@/lib/db/connect";
import { Review } from "@/models/Commerce";
import { Product } from "@/models/Product";

/** Recounts a product's stars from its approved reviews. Returns its slug for cache refreshes. */
export async function recountRating(productId: string | Types.ObjectId): Promise<string | null> {
  await connectDb();
  const id = new Types.ObjectId(String(productId));
  const [agg] = await Review.aggregate<{ avg: number; n: number }>([
    { $match: { product: id, status: "approved" } },
    { $group: { _id: null, avg: { $avg: "$rating" }, n: { $sum: 1 } } },
  ]);
  const p = await Product.findByIdAndUpdate(
    id,
    { $set: { "rating.average": agg ? Math.round(agg.avg * 10) / 10 : 0, "rating.count": agg?.n ?? 0 } },
    { returnDocument: "after" },
  )
    .select("slug")
    .lean();
  return p?.slug ?? null;
}
