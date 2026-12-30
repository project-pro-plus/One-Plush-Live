"use server";

import { updateTag } from "next/cache";
import { trusted, Types, type ClientSession } from "mongoose";
import { guarded, parse, snapshot } from "@/lib/admin/action";
import { csvObjects } from "@/lib/admin/csv";
import { objectId, slugify, toImageRef } from "@/lib/admin/fields";
import { cleanHtml } from "@/lib/admin/html";
import { bulkInput, productInput, purgeInput } from "@/lib/admin/product-schema";
import type { AdminResult } from "@/lib/admin/types";
import { TAGS } from "@/lib/catalog/tags";
import { baseFrom, inheritPrice, toStored, type StoredPrice } from "@/lib/catalog/variant-base";
import { filterValue } from "@/lib/catalog/filter-values";
import { COLOR_KEY, syncImported, toOptions, typesOf, type VariantValues } from "@/lib/catalog/variant-types";
import { connectDb } from "@/lib/db/connect";
import { sendPriceDropAlerts, sendRestockAlerts } from "@/lib/alerts/restock";
import { HttpError } from "@/lib/security/http";
import {
  Attribute,
  Brand,
  Cart,
  Category,
  Coupon,
  InventoryLog,
  Post,
  Product,
  ProductCollection,
  Promotion,
  Review,
  StockAlert,
  User,
} from "@/models";
import { after } from "next/server";

type Variant = {
  _id: Types.ObjectId;
  sku: string;
  stock: number;
  reserved: number;
  priceCents: number;
  compareAtCents?: number | null;
  [k: string]: unknown;
};

async function categoryPathsFor(ids: string[]) {
  const cats = await Category.find({ _id: trusted({ $in: ids }) })
    .select("path ancestors")
    .lean();
  if (cats.length !== ids.length) throw new HttpError(400, "One of the categories no longer exists.");
  return [...new Set(cats.flatMap((c) => [...(c.ancestors ?? []).map((a) => a.path ?? ""), c.path]))].filter(Boolean);
}

function refresh(slugs: string[]) {
  updateTag(TAGS.products);
  updateTag(TAGS.search);
  for (const s of new Set(slugs)) updateTag(TAGS.product(s));
}

/** Creates or updates a product. Stock typed here is a stocktake: the difference is logged. */
export async function saveProductAction(id: string | null, input: unknown): Promise<AdminResult<{ id: string }>> {
  return guarded("products:edit", async ({ actor, log }) => {
    const d = parse(productInput, input);
    const brand = await Brand.findById(d.brand).select("name").lean();
    if (!brand) return { ok: false, error: "Choose a brand.", fields: { brand: "Choose a brand" } };
    const categoryPaths = await categoryPathsFor(d.categories);
    const known = await Attribute.find({ kind: "variant", key: trusted({ $in: d.variantTypes }) })
      .select("key")
      .lean();
    // Only values that are still in the catalogue are kept.
    const filters = await Attribute.find({ kind: "filter" }).select("key values.value").lean();
    const allowed = new Set(filters.flatMap((a) => a.values.map((x) => filterValue(a.key, x.value))));
    const filterValues = [...new Set(d.filterValues)].filter((x) => allowed.has(x));
    const conn = await connectDb();
    let saved: { id: string; slug: string; oldSlug?: string; restocked: string[]; cheaper: boolean } = {
      id: "",
      slug: d.slug,
      restocked: [],
      cheaper: false,
    };

    await conn.connection.transaction(async (session: ClientSession) => {
      const doc = id
        ? await Product.findById(parse(objectId, id)).select("+variants.costCents").session(session)
        : new Product();
      if (!doc) throw new HttpError(404, "That product no longer exists.");
      const before = id ? snapshot(doc.toObject()) : null;
      const old = new Map((doc.variants as unknown as Variant[]).map((v) => [String(v._id), v]));
      // A type the product already uses stays usable even if it left the catalogue.
      const used = id ? typesOf(doc as unknown as { variantTypes?: string[]; variants: VariantValues[] }) : [];
      if (d.variantTypes.some((k) => !used.includes(k) && !known.some((a) => a.key === k)))
        throw new HttpError(409, "One of the variant types no longer exists. Please reload.");
      const logs: Record<string, unknown>[] = [];
      const restocked: string[] = [];
      let cheaper = false;

      const kept = new Set(d.variants.map((v) => v.id).filter(Boolean));
      for (const [vid, v] of old)
        if (!kept.has(vid) && v.reserved > 0)
          throw new HttpError(
            409,
            `${v.sku} is held by an unpaid order and can’t be removed yet. Switch it off instead.`,
          );

      const usual = { price: d.price, sale: d.sale };
      const variants = d.variants.map((v, i) => {
        const money = toStored(inheritPrice(usual, v));
        const prev = v.id ? old.get(v.id) : undefined;
        if (v.id && !prev) throw new HttpError(409, "This product was changed in another tab. Please reload.");
        const stock = v.stock;
        const color = d.variantTypes.includes(COLOR_KEY) ? v.options[COLOR_KEY] : "";
        if (prev && money.priceCents < prev.priceCents) cheaper = true;
        const was = prev?.stock ?? 0;
        if (stock !== was) {
          logs.push({
            product: doc._id,
            sku: v.sku,
            delta: stock - was,
            before: was,
            after: stock,
            reason: prev ? "stocktake" : "received",
            by: actor.id,
            note: "Product form",
          });
          if (prev && was - prev.reserved <= 0 && stock - prev.reserved > 0) restocked.push(String(prev._id));
        }
        return {
          _id: prev?._id ?? new Types.ObjectId(),
          sku: v.sku,
          name: v.name || undefined,
          color: color ? { name: color, hex: v.colorHex || undefined } : undefined,
          ...toOptions(v.options, d.variantTypes),
          ...money,
          costCents: v.cost ?? undefined,
          stock,
          reserved: prev?.reserved ?? 0,
          image: toImageRef(v.image),
          isDefault: v.isDefault,
          active: v.active,
          position: i,
        };
      });
      if (!variants.some((v) => v.isDefault)) variants[0].isDefault = true;
      else {
        let first = true;
        for (const v of variants) {
          if (!v.isDefault) continue;
          v.isDefault = first;
          first = false;
        }
      }

      const oldSlug = doc.slug;
      doc.set({
        title: d.title,
        slug: d.slug,
        brand: brand._id,
        brandName: brand.name,
        categories: d.categories,
        primaryCategory: d.categories[0],
        categoryPaths,
        tags: [...new Set(d.tags.map((t) => t.toLowerCase()))],
        shortDescription: d.shortDescription || undefined,
        description: cleanHtml(d.description) || undefined,
        howToUse: cleanHtml(d.howToUse) || undefined,
        ingredients: d.ingredients || undefined,
        benefits: d.benefits,
        images: d.images.map(toImageRef),
        videoUrl: d.videoUrl || undefined,
        base: toStored(usual),
        variantTypes: d.variantTypes,
        variants,
        availability: d.availability,
        preOrderEtaDays: d.availability === "preorder" ? (d.preOrderEtaDays ?? undefined) : undefined,
        filterValues,
        flags: d.flags,
        status: d.status,
        seo: { title: d.seo.title || undefined, description: d.seo.description || undefined, noindex: d.seo.noindex },
      });
      await doc.save({ session });
      if (logs.length) await InventoryLog.create(logs, { session, ordered: true });
      await log(
        id ? "product.update" : "product.create",
        { type: "product", id: String(doc._id), label: d.title },
        { before, after: snapshot(doc.toObject()) },
      );
      saved = {
        id: String(doc._id),
        slug: doc.slug,
        oldSlug: oldSlug !== doc.slug ? oldSlug : undefined,
        restocked,
        cheaper,
      };
    });

    refresh([saved.slug, ...(saved.oldSlug ? [saved.oldSlug] : [])]);
    if (saved.restocked.length) after(() => sendRestockAlerts(saved.id, saved.restocked));
    if (saved.cheaper) after(() => sendPriceDropAlerts(saved.id));
    return { ok: true, data: { id: saved.id } };
  });
}

export async function duplicateProductAction(id: string): Promise<AdminResult<{ id: string }>> {
  return guarded("products:edit", async ({ log }) => {
    const p = await Product.findById(parse(objectId, id)).select("+variants.costCents").lean();
    if (!p) throw new HttpError(404, "That product no longer exists.");
    const tag = Math.random().toString(36).slice(2, 6).toUpperCase();
    const { _id, createdAt, updatedAt, publishedAt, rating, salesCount, ...rest } = p as typeof p & {
      createdAt?: Date;
      updatedAt?: Date;
    };
    void _id;
    void createdAt;
    void updatedAt;
    void publishedAt;
    void rating;
    void salesCount;
    const copy = await Product.create({
      ...rest,
      title: `${p.title} (copy)`,
      slug: `${p.slug}-copy-${tag.toLowerCase()}`.slice(0, 120),
      status: "draft",
      variants: p.variants.map((v) => ({
        ...v,
        _id: new Types.ObjectId(),
        sku: `${v.sku}-${tag}`.slice(0, 40),
        stock: 0,
        reserved: 0,
      })),
    });
    await log(
      "product.duplicate",
      { type: "product", id: String(copy._id), label: copy.title },
      { before: { from: id } },
    );
    return { ok: true, message: "Copied as a draft with no stock.", data: { id: String(copy._id) } };
  });
}

/**
 * Deletes products for good, even ones that were ordered: past orders keep their own copy of the
 * title, price and picture, so they still read correctly. Reviews and stock alerts go with the
 * product, and it is taken out of bags, wishlists, collections, articles and coupon/promotion lists.
 */
export async function purgeProductsAction(input: unknown): Promise<AdminResult> {
  return guarded("products:edit", async ({ log }) => {
    const { ids } = parse(purgeInput, input);
    const keys = ids.map((id) => new Types.ObjectId(id));
    const products = await Product.find({ _id: trusted({ $in: keys }) }).lean();
    if (!products.length) throw new HttpError(404, "Those products no longer exist.");
    const held = products.filter((p) => p.variants.some((v) => v.reserved > 0));
    if (held.length)
      throw new HttpError(
        409,
        `An unpaid order is holding ${held.map((p) => `“${p.title}”`).join(", ")}. Cancel or complete it first.`,
      );
    const gift = await Promotion.findOne({ "scope.gift.product": trusted({ $in: keys }) })
      .select("name")
      .lean();
    if (gift)
      throw new HttpError(
        409,
        `A product is the free gift in the promotion “${gift.name}”. Change that first.`,
      );
    const found = products.map((p) => p._id);
    const $in = trusted({ $in: found });
    const scope = {
      "scope.products": $in,
      "scope.excludeProducts": $in,
      "scope.buyXGetY.getProducts": $in,
    };
    await Promise.all([
      Product.deleteMany({ _id: $in }),
      Review.deleteMany({ product: $in }),
      StockAlert.deleteMany({ product: $in }),
      Cart.updateMany({}, { $pull: { items: { product: $in }, savedForLater: { product: $in } } }),
      User.updateMany({ wishlist: $in }, { $pull: { wishlist: $in } }),
      ProductCollection.updateMany({ products: $in }, { $pull: { products: $in } }),
      Post.updateMany({ relatedProducts: $in }, { $pull: { relatedProducts: $in } }),
      Coupon.updateMany({}, { $pull: scope }),
      Promotion.updateMany({}, { $pull: scope }),
    ]);
    for (const p of products)
      await log("product.purge", { type: "product", id: String(p._id), label: p.title }, { before: snapshot(p) });
    refresh(products.map((p) => p.slug));
    return {
      ok: true,
      message: `Permanently deleted ${products.length} product${products.length === 1 ? "" : "s"}.`,
    };
  });
}

export async function bulkProductsAction(input: unknown): Promise<AdminResult> {
  return guarded("products:edit", async ({ log }) => {
    const { ids, op } = parse(bulkInput, input);
    const products = await Product.find({ _id: trusted({ $in: ids }) });
    for (const p of products) {
      if (op.kind === "status") p.status = op.status;
      if (op.kind === "flag") p.set(`flags.${op.flag}`, op.on);
      // The product's own price moves with its variants, so they keep inheriting it.
      const priced = p.variants as unknown as StoredPrice[];
      for (const v of p.base?.priceCents != null ? [...priced, p.base as StoredPrice] : priced) {
        if (op.kind === "price")
          v.priceCents = Math.max(100, Math.round((v.priceCents * (1 + op.percent / 100)) / 100) * 100);
        if (op.kind === "compareAt") v.compareAtCents = op.mode === "clear" ? undefined : v.priceCents;
      }
      await p.save();
    }
    await log("product.bulk", { type: "product", label: `${products.length} products` }, { after: op });
    refresh(products.map((p) => p.slug));
    if (op.kind === "price" && op.percent < 0)
      after(() => Promise.all(products.map((p) => sendPriceDropAlerts(String(p._id)))));
    return { ok: true, message: `Updated ${products.length} product${products.length === 1 ? "" : "s"}.` };
  });
}

/**
 * CSV import. One row per variant. Rows for a product that exists update its variants by SKU
 * (adding new ones); a product that doesn't exist yet is created as a draft.
 * Columns: slug, title, brand_slug, category_path, status, sku, variant_name, color_name,
 * color_hex, size, price, compare_at, cost, stock, availability
 */
export async function importProductsAction(
  csv: string,
): Promise<AdminResult<{ created: number; updated: number; errors: string[] }>> {
  return guarded("products:edit", async ({ actor, log }) => {
    if (typeof csv !== "string" || csv.length > 5_000_000)
      throw new HttpError(400, "The file is too large (5 MB at most).");
    const rows = csvObjects(csv);
    if (!rows.length) throw new HttpError(400, "The file has no rows.");
    if (!("sku" in rows[0]) || !("slug" in rows[0]))
      throw new HttpError(400, "The file needs at least “slug” and “sku” columns.");
    const groups = new Map<string, Record<string, string>[]>();
    for (const r of rows.slice(0, 5000)) {
      const slug = slugify(r.slug ?? "");
      if (slug) groups.set(slug, [...(groups.get(slug) ?? []), r]);
    }
    const errors: string[] = [];
    let created = 0;
    let updated = 0;
    const money = (v: string | undefined) =>
      v && v.trim() !== "" && Number.isFinite(Number(v.replace(/,/g, "")))
        ? Math.round(Number(v.replace(/,/g, "")) * 100)
        : undefined;
    const whole = (v: string | undefined) => (v && /^\d+$/.test(v.trim()) ? Number(v) : undefined);
    const touched: string[] = [];

    for (const [slug, list] of groups) {
      try {
        let p = await Product.findOne({ slug });
        const first = list[0];
        if (!p) {
          const brand = await Brand.findOne({ slug: slugify(first.brand_slug ?? "") }).lean();
          const cat = await Category.findOne({ path: (first.category_path ?? "").trim().toLowerCase() }).lean();
          if (!brand || !cat || !first.title) {
            errors.push(`${slug}: new products need title, brand_slug and category_path`);
            continue;
          }
          p = new Product({
            title: first.title.slice(0, 160),
            slug,
            brand: brand._id,
            brandName: brand.name,
            categories: [cat._id],
            primaryCategory: cat._id,
            categoryPaths: [...(cat.ancestors ?? []).map((a) => a.path), cat.path],
            status: "draft",
            variants: [],
          });
          created++;
        } else updated++;
        const typesBefore = typesOf(p as unknown as { variantTypes?: string[]; variants: VariantValues[] });
        const logs: Record<string, unknown>[] = [];
        for (const r of list) {
          const sku = (r.sku ?? "").trim().toUpperCase();
          if (!/^[A-Z0-9][A-Z0-9._-]{1,39}$/.test(sku)) {
            errors.push(`${slug}: bad SKU “${r.sku}”`);
            continue;
          }
          let v = (p.variants as unknown as Variant[]).find((x) => x.sku === sku);
          if (!v) {
            const price = money(r.price);
            if (price == null) {
              errors.push(`${sku}: a new variant needs a price`);
              continue;
            }
            p.variants.push({ sku, priceCents: price, stock: 0 });
            v = p.variants.at(-1) as unknown as Variant;
          }
          const set = (k: string, val: unknown) =>
            val !== undefined && val !== "" && ((v as Record<string, unknown>)[k] = val);
          set("name", r.variant_name);
          set("size", r.size);
          // Files exported before the change call the color a shade.
          const colorName = r.color_name || r.shade_name;
          const colorHex = r.color_hex || r.shade_hex;
          if (colorName)
            set("color", { name: colorName, hex: /^#[0-9a-f]{6}$/i.test(colorHex ?? "") ? colorHex : undefined });
          set("priceCents", money(r.price));
          if ("compare_at" in r) v.compareAtCents = money(r.compare_at) ?? undefined;
          set("costCents", money(r.cost));
          const stock = whole(r.stock);
          if (stock !== undefined && stock !== v.stock) {
            logs.push({
              product: p._id,
              sku,
              delta: stock - v.stock,
              before: v.stock,
              after: stock,
              reason: "stocktake",
              by: actor.id,
              note: "CSV import",
            });
            v.stock = stock;
          }
        }
        if (first.status && ["draft", "active", "archived"].includes(first.status)) p.status = first.status as "draft";
        if (first.availability && ["ready", "preorder"].includes(first.availability))
          p.availability = first.availability as "ready";
        if (!p.variants.length) {
          errors.push(`${slug}: no usable rows`);
          continue;
        }
        p.set("base", baseFrom(p.variants));
        const synced = syncImported(typesBefore, p.variants as unknown as VariantValues[]);
        p.set("variantTypes", synced.types);
        p.variants.forEach((v, i) => v.set("options", synced.options[i]));
        await p.save();
        if (logs.length) await InventoryLog.create(logs);
        touched.push(slug);
      } catch (err) {
        errors.push(`${slug}: ${(err as Error).message.slice(0, 160)}`);
      }
    }
    await log(
      "product.import",
      { type: "product", label: `${created} new, ${updated} updated` },
      { after: { errors: errors.slice(0, 20) } },
    );
    refresh(touched);
    return {
      ok: true,
      message: `${created} created, ${updated} updated${errors.length ? `, ${errors.length} problem${errors.length === 1 ? "" : "s"}` : ""}.`,
      data: { created, updated, errors: errors.slice(0, 50) },
    };
  });
}
