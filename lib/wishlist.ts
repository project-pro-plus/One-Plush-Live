import "server-only";
import { trusted } from "mongoose";
import { connectDb } from "@/lib/db/connect";
import { Product } from "@/models/Product";
import { User } from "@/models/User";

export const MAX_WISHLIST = 100;

/** A signed-in customer's wishlist as product slugs, newest first. */
export async function getWishlist(userId: string): Promise<string[]> {
  await connectDb();
  const user = await User.findById(userId).select("wishlist").lean();
  const ids = (user?.wishlist ?? []).map(String);
  if (!ids.length) return [];
  const rows = await Product.find({ _id: trusted({ $in: ids }), status: "active" })
    .select("slug")
    .lean();
  const slug = new Map(rows.map((p) => [String(p._id), p.slug]));
  return ids.map((id) => slug.get(id)).filter((s): s is string => !!s);
}

export async function changeWishlist(userId: string, op: "add" | "remove" | "merge", slugs: string[]) {
  await connectDb();
  const products = await Product.find({ slug: trusted({ $in: slugs }) })
    .select("slug")
    .lean();
  const user = await User.findById(userId).select("wishlist");
  if (!user) return [];
  const given = slugs.flatMap((s) => products.filter((p) => p.slug === s).map((p) => String(p._id)));
  const rest = user.wishlist.map(String).filter((id) => !given.includes(id));
  // Merging keeps the account's own order first; a new heart goes to the top.
  const next = op === "remove" ? rest : op === "add" ? [...given, ...rest] : [...user.wishlist.map(String), ...given];
  user.set("wishlist", [...new Set(next)].slice(0, MAX_WISHLIST));
  await user.save();
  return getWishlist(userId);
}
