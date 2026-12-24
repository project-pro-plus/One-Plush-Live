import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { trusted } from "mongoose";
import type { PromoRule } from "@/lib/cart/promotions";
import { TAGS } from "@/lib/catalog/tags";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { Promotion, type PromotionDoc } from "@/models/Commerce";

const ids = (v: readonly unknown[] | null | undefined) => (v ?? []).map(String);

export function toPromoRule(p: PromotionDoc & { _id: unknown }): PromoRule {
  const s = p.scope;
  return {
    id: String(p._id),
    kind: p.kind,
    label: p.banner?.title?.trim() || p.name,
    priority: p.priority ?? 0,
    combinable: !!p.combinable,
    scope: {
      allProducts: s?.allProducts ?? true,
      products: ids(s?.products),
      brands: ids(s?.brands),
      categories: ids(s?.categories),
      excludeProducts: ids(s?.excludeProducts),
      excludeBrands: ids(s?.excludeBrands),
      excludeCategories: ids(s?.excludeCategories),
      excludeSaleItems: s?.excludeSaleItems ?? false,
    },
    discount: p.discount?.type
      ? { type: p.discount.type, value: p.discount.value ?? 0, maxCents: p.discount.maxCents ?? null }
      : null,
    buyXGetY: p.buyXGetY?.buyQty
      ? { buyQty: p.buyXGetY.buyQty, getQty: p.buyXGetY.getQty ?? 1, getPercentOff: p.buyXGetY.getPercentOff ?? 100 }
      : null,
    gift:
      p.gift?.product && p.gift.variantId
        ? {
            thresholdCents: p.gift.thresholdCents ?? 0,
            productId: String(p.gift.product),
            variantId: String(p.gift.variantId),
          }
        : null,
    tiers: (p.tiers ?? []).map((t) => ({ minSubtotalCents: t.minSubtotalCents, percent: t.percent ?? 0 })),
    freeDeliveryMinCents: p.freeDeliveryMinCents ?? null,
    endsAt: p.endsAt ? p.endsAt.toISOString() : null,
    showCountdown: !!p.showCountdown,
  };
}

const running = (now: Date) => ({
  active: true,
  startsAt: trusted({ $lte: now }),
  $or: [{ endsAt: null }, { endsAt: trusted({ $gt: now }) }],
});

/** Offers running right now, read fresh: the bag and checkout always use the latest rules. */
export async function activePromotions(now = new Date()): Promise<PromoRule[]> {
  if (!isDbConfigured()) return [];
  await connectDb();
  const list = await Promotion.find(running(now)).limit(100).lean();
  return list.map((p) => toPromoRule(p as never));
}

/**
 * Sales shown on product cards and pages. Cached, and the cache ends exactly when the
 * next offer starts or ends (at most a day), so a flash sale appears and disappears on time.
 */
export async function getSaleRules(): Promise<PromoRule[]> {
  "use cache";
  cacheTag(TAGS.promotions);
  if (!isDbConfigured()) {
    cacheLife("hours");
    return [];
  }
  await connectDb();
  const now = new Date();
  const [current, next] = await Promise.all([
    Promotion.find({ ...running(now), kind: trusted({ $in: ["sale", "flash_sale"] }) })
      .limit(50)
      .lean(),
    Promotion.findOne({ active: true, kind: trusted({ $in: ["sale", "flash_sale"] }), startsAt: trusted({ $gt: now }) })
      .sort({ startsAt: 1 })
      .select("startsAt")
      .lean(),
  ]);
  const boundaries = [next?.startsAt, ...current.map((p) => p.endsAt)]
    .filter((d): d is Date => !!d)
    .map((d) => +d - +now);
  const seconds = Math.max(60, Math.min(86_400, Math.ceil(Math.min(86_400_000, ...boundaries) / 1000)));
  cacheLife({ stale: 60, revalidate: seconds, expire: seconds });
  return current.map((p) => toPromoRule(p as never));
}
