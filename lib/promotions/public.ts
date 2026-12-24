import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { TAGS } from "@/lib/catalog/tags";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { toAsset, type ImageRef } from "@/lib/media/ref";
import type { MediaAsset } from "@/lib/media/url";
import { Promotion } from "@/models/Commerce";

export type FlashSale = {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  endsAt: string;
  image: MediaAsset | null;
};

/** The running promotion with a countdown, if any (the one ending soonest). */
export async function getFlashSale(): Promise<FlashSale | null> {
  "use cache";
  cacheTag(TAGS.promotions);
  cacheLife("minutes");
  if (!isDbConfigured()) return null;
  await connectDb();
  const now = new Date();
  const list = await Promotion.find({ active: true, showCountdown: true }).sort({ endsAt: 1 }).lean();
  const p = list.find((x) => x.startsAt <= now && x.endsAt && x.endsAt > now);
  if (!p?.endsAt) return null;
  return {
    id: String(p._id),
    title: p.banner?.title || p.name,
    subtitle: p.banner?.subtitle ?? "",
    href: p.banner?.href || "/offers",
    endsAt: p.endsAt.toISOString(),
    image: toAsset(p.banner?.image as ImageRef | undefined),
  };
}
