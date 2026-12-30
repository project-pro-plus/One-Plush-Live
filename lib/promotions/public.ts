import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { trusted } from "mongoose";
import { TAGS } from "@/lib/catalog/tags";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { toAsset, type ImageRef } from "@/lib/media/ref";
import type { MediaAsset } from "@/lib/media/url";
import { Category } from "@/models/Catalog";
import { Promotion, PROMOTION_ORDER } from "@/models/Commerce";
import { Product } from "@/models/Product";

export type FlashSale = {
  id: string;
  title: string;
  endsAt: string;
  cta: { label: string; href: string };
  image: MediaAsset | null;
};

/**
 * Running offers with an end date (so a countdown), in the Admin → Offers order: the home page shows them
 * as a slider, one sale per slide. The button opens the product or category picked in
 * the admin, else the shop (an older offer's free-text link, if it has one).
 */
export async function getFlashSales(): Promise<FlashSale[]> {
  "use cache";
  cacheTag(TAGS.promotions, TAGS.products, TAGS.categories);
  cacheLife("minutes");
  if (!isDbConfigured()) return [];
  await connectDb();
  const now = new Date();
  const list = (
    await Promotion.find({
      active: true,
      kind: trusted({ $in: ["sale", "flash_sale"] }),
      endsAt: trusted({ $gt: new Date() }),
    })
      .sort(PROMOTION_ORDER)
      .limit(50)
      .lean()
  )
    .filter((p) => p.startsAt <= now && p.endsAt && p.endsAt > now)
    .slice(0, 8);
  if (!list.length) return [];

  const pick = (type: "product" | "category") =>
    list.filter((p) => p.banner?.linkType === type && p.banner.linkId).map((p) => p.banner!.linkId!);
  const [products, categories] = await Promise.all([
    Product.find({ _id: trusted({ $in: pick("product") }), status: "active" })
      .select("slug")
      .lean(),
    Category.find({ _id: trusted({ $in: pick("category") }), active: true })
      .select("path")
      .lean(),
  ]);
  const productHref = new Map(products.map((p) => [String(p._id), `/p/${p.slug}`]));
  const categoryHref = new Map(categories.map((c) => [String(c._id), `/c/${c.path}`]));

  return list.map((p) => {
    const b = p.banner;
    const id = b?.linkId ? String(b.linkId) : "";
    const href =
      (b?.linkType === "product" ? productHref.get(id) : b?.linkType === "category" ? categoryHref.get(id) : null) ||
      (b?.linkType === "shop" ? "/shop" : b?.href) ||
      "/shop";
    return {
      id: String(p._id),
      title: b?.title || p.name,
      endsAt: p.endsAt!.toISOString(),
      cta: { label: b?.buttonLabel?.trim() || "Shop the sale", href },
      image: toAsset(b?.image as ImageRef | undefined),
    };
  });
}
