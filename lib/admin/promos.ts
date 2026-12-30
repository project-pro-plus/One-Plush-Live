import "server-only";
import { trusted } from "mongoose";
import { categoryOptions } from "@/lib/admin/catalog";
import type { CouponValue, PromotionValue, ScopeOptions } from "@/components/admin/promo-forms";
import { Brand } from "@/models/Catalog";
import type { CouponDoc, PromotionDoc } from "@/models/Commerce";
import { Product } from "@/models/Product";

const local = (d: Date | null | undefined) => (d ? new Date(+d + 330 * 60_000).toISOString().slice(0, 16) : "");
const rs = (c: number | null | undefined) => (c == null ? "" : String(c / 100));
const ids = (v: readonly unknown[] | null | undefined) => (v ?? []).map(String);

export async function scopeOptions(): Promise<ScopeOptions> {
  const [brands, cats, products] = await Promise.all([
    Brand.find().sort({ name: 1 }).select("name").lean(),
    categoryOptions(),
    Product.find({ status: trusted({ $ne: "archived" }) })
      .sort({ brandName: 1, title: 1 })
      .select("title brandName")
      .limit(3000)
      .lean(),
  ]);
  return {
    brands: brands.map((b) => ({ id: String(b._id), label: b.name })),
    categories: cats.map((c) => ({ id: c.id, label: c.label })),
    products: products.map((p) => ({ id: String(p._id), label: `${p.brandName} — ${p.title}` })),
  };
}

const scopeValue = (s: PromotionDoc["scope"] | CouponDoc["scope"] | null | undefined) => ({
  allProducts: s?.allProducts ?? true,
  products: ids(s?.products),
  brands: ids(s?.brands),
  categories: ids(s?.categories),
  excludeProducts: ids(s?.excludeProducts),
  excludeBrands: ids(s?.excludeBrands),
  excludeCategories: ids(s?.excludeCategories),
  excludeSaleItems: s?.excludeSaleItems ?? false,
});

export function promotionValue(
  p: PromotionDoc | null,
  img: (r: unknown) => PromotionValue["banner"]["image"],
): PromotionValue {
  const fixed = p?.discount?.type === "fixed";
  const linkType = p?.banner?.linkId && p.banner.linkType ? p.banner.linkType : "shop";
  return {
    name: p?.name ?? "",
    active: p?.active ?? true,
    startsAt: local(p?.startsAt ?? new Date()),
    endsAt: local(p?.endsAt),
    combinable: p?.combinable ?? false,
    scope: scopeValue(p?.scope),
    discountType: p?.discount?.type ?? "percent",
    discountValue: p?.discount?.value != null ? String(fixed ? p.discount.value / 100 : p.discount.value) : "",
    discountMax: rs(p?.discount?.maxCents),
    minOrder: rs(p?.minOrderCents),
    banner: {
      title: p?.banner?.title ?? "",
      buttonLabel: p?.banner?.buttonLabel ?? "",
      linkType,
      linkId: linkType !== "shop" && p?.banner?.linkId ? String(p.banner.linkId) : "",
      image: img(p?.banner?.image),
    },
  };
}

export function couponValue(c: CouponDoc | null): CouponValue {
  return {
    code: c?.code ?? "",
    description: c?.description ?? "",
    type: c?.type ?? "percent",
    value: c ? String(c.type === "fixed" ? (c.value ?? 0) / 100 : (c.value ?? 0)) : "10",
    minOrder: rs(c?.minOrderCents ?? 0),
    maxDiscount: rs(c?.maxDiscountCents),
    usageLimit: c?.usageLimit ? String(c.usageLimit) : "",
    usageLimitPerCustomer: String(c?.usageLimitPerCustomer ?? 1),
    firstOrderOnly: c?.firstOrderOnly ?? false,
    registeredOnly: c?.registeredOnly ?? false,
    startsAt: local(c?.startsAt),
    endsAt: local(c?.endsAt),
    scope: scopeValue(c?.scope),
    combinable: c?.combinable ?? false,
    active: c?.active ?? true,
  };
}
