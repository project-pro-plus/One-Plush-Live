"use server";

import { updateTag } from "next/cache";
import { guarded, parse, setOrUnset, snapshot } from "@/lib/admin/action";
import { assertNoLoop, rebuildCategoryPaths } from "@/lib/admin/catalog";
import { attributeInput, brandInput, categoryInput, collectionInput, VARIANT_KEYS } from "@/lib/admin/catalog-schemas";
import { objectId, toImageRef } from "@/lib/admin/fields";
import { cleanHtml } from "@/lib/admin/html";
import type { AdminResult } from "@/lib/admin/types";
import { TAGS } from "@/lib/catalog/tags";
import { HttpError } from "@/lib/security/http";
import { Attribute, Brand, Category, Product, ProductCollection } from "@/models";
import { trusted } from "mongoose";

const seoOf = (s: { title: string; description: string; noindex: boolean }) => ({
  title: s.title || undefined,
  description: s.description || undefined,
  noindex: s.noindex,
});
const idOrNull = (id: unknown) => (id == null ? null : parse(objectId, id));

/* ───────────────────────────── brands ───────────────────────────── */

export async function saveBrandAction(id: string | null, input: unknown): Promise<AdminResult<{ id: string }>> {
  return guarded("catalog:edit", async ({ log }) => {
    const d = parse(brandInput, input);
    const values = {
      ...d,
      origin: d.origin || undefined,
      country: d.country || undefined,
      description: cleanHtml(d.description),
      logo: toImageRef(d.logo),
      banner: toImageRef(d.banner),
      seo: seoOf(d.seo),
    };
    const key = idOrNull(id);
    const before = key ? await Brand.findById(key).lean() : null;
    if (key && !before) throw new HttpError(404, "That brand no longer exists.");
    const saved = key
      ? await Brand.findByIdAndUpdate(key, setOrUnset(values), { returnDocument: "after", runValidators: true })
      : await Brand.create(values);
    if (before && before.name !== d.name) await Product.updateMany({ brand: saved!._id }, { brandName: d.name });
    await log(
      key ? "brand.update" : "brand.create",
      { type: "brand", id: String(saved!._id), label: d.name },
      { before: snapshot(before), after: snapshot(values) },
    );
    updateTag(TAGS.brands);
    if (before && (before.name !== d.name || before.slug !== d.slug)) updateTag(TAGS.products);
    return { ok: true, data: { id: String(saved!._id) } };
  });
}

export async function deleteBrandAction(id: string): Promise<AdminResult> {
  return guarded("catalog:edit", async ({ log }) => {
    const key = parse(objectId, id);
    const n = await Product.countDocuments({ brand: key });
    if (n)
      throw new HttpError(409, `${n} product${n === 1 ? " uses" : "s use"} this brand. Move or delete them first.`);
    const b = await Brand.findByIdAndDelete(key).lean();
    await log("brand.delete", { type: "brand", id, label: b?.name }, { before: snapshot(b) });
    updateTag(TAGS.brands);
    return { ok: true, message: "Brand deleted." };
  });
}

/* ───────────────────────────── categories ───────────────────────────── */

export async function saveCategoryAction(id: string | null, input: unknown): Promise<AdminResult<{ id: string }>> {
  return guarded("catalog:edit", async ({ log }) => {
    const d = parse(categoryInput, input);
    const key = idOrNull(id);
    await assertNoLoop(key, d.parent);
    if (d.parent && !(await Category.exists({ _id: d.parent }))) throw new HttpError(400, "Choose an existing parent.");
    const before = key ? await Category.findById(key).lean() : null;
    if (key && !before) throw new HttpError(404, "That category no longer exists.");
    const values = {
      ...d,
      description: d.description || undefined,
      image: toImageRef(d.image),
      banner: toImageRef(d.banner),
      seo: seoOf(d.seo),
    };
    const saved = key
      ? await Category.findByIdAndUpdate(key, setOrUnset(values), { returnDocument: "after", runValidators: true })
      : await Category.create({ ...values, path: `~new-${Date.now()}` });
    await rebuildCategoryPaths();
    await log(
      key ? "category.update" : "category.create",
      { type: "category", id: String(saved!._id), label: d.name },
      { before: snapshot(before), after: snapshot(values) },
    );
    updateTag(TAGS.categories);
    updateTag(TAGS.products);
    return { ok: true, data: { id: String(saved!._id) } };
  });
}

export async function deleteCategoryAction(id: string): Promise<AdminResult> {
  return guarded("catalog:edit", async ({ log }) => {
    const key = parse(objectId, id);
    if (await Category.exists({ parent: key })) throw new HttpError(409, "Move or delete its sub-categories first.");
    const n = await Product.countDocuments({ categories: key });
    if (n) throw new HttpError(409, `${n} product${n === 1 ? " is" : "s are"} in this category. Move them first.`);
    const c = await Category.findByIdAndDelete(key).lean();
    await log("category.delete", { type: "category", id, label: c?.name }, { before: snapshot(c) });
    updateTag(TAGS.categories);
    return { ok: true, message: "Category deleted." };
  });
}

/* ───────────────────────────── attributes ───────────────────────────── */

export async function saveAttributeAction(id: string | null, input: unknown): Promise<AdminResult<{ id: string }>> {
  return guarded("catalog:edit", async ({ log }) => {
    const d = parse(attributeInput, input);
    const key = idOrNull(id);
    const before = key ? await Attribute.findById(key).lean() : null;
    const kind = VARIANT_KEYS.includes(d.key) ? "variant" : "filter";
    if (before?.kind === "variant" && before.key !== d.key)
      throw new HttpError(400, "The key of a variant attribute can’t be changed.");
    const saved = key
      ? await Attribute.findByIdAndUpdate(
          key,
          { $set: { ...d, kind } },
          { returnDocument: "after", runValidators: true },
        )
      : await Attribute.create({ ...d, kind });
    if (!saved) throw new HttpError(404, "That attribute no longer exists.");
    await log(
      key ? "attribute.update" : "attribute.create",
      { type: "attribute", id: String(saved._id), label: d.name },
      { before: snapshot(before), after: snapshot(d) },
    );
    updateTag(TAGS.attributes);
    return { ok: true, data: { id: String(saved._id) } };
  });
}

export async function deleteAttributeAction(id: string): Promise<AdminResult> {
  return guarded("catalog:edit", async ({ log }) => {
    const key = parse(objectId, id);
    if (await Attribute.exists({ _id: key, kind: "variant" }))
      throw new HttpError(400, "Size and color are used by product variants and can’t be deleted.");
    const a = await Attribute.findByIdAndDelete(key).lean();
    await log("attribute.delete", { type: "attribute", id, label: a?.name }, { before: snapshot(a) });
    updateTag(TAGS.attributes);
    return { ok: true, message: "Attribute deleted." };
  });
}

/* ───────────────────────────── collections ───────────────────────────── */

export async function saveCollectionAction(id: string | null, input: unknown): Promise<AdminResult<{ id: string }>> {
  return guarded("catalog:edit", async ({ log }) => {
    const d = parse(collectionInput, input);
    const found = await Product.find({ slug: trusted({ $in: d.products }) })
      .select("_id slug")
      .lean();
    const missing = d.products.filter((s) => !found.some((p) => p.slug === s));
    if (missing.length)
      return {
        ok: false,
        error: `Unknown product: ${missing.slice(0, 3).join(", ")}`,
        fields: { products: "Check the product addresses" },
      };
    const order = new Map(d.products.map((s, i) => [s, i]));
    const values = {
      ...d,
      description: d.description || undefined,
      banner: toImageRef(d.banner),
      products: found.sort((a, b) => order.get(a.slug)! - order.get(b.slug)!).map((p) => p._id),
      seo: seoOf(d.seo),
    };
    const key = idOrNull(id);
    const before = key ? await ProductCollection.findById(key).lean() : null;
    const saved = key
      ? await ProductCollection.findByIdAndUpdate(key, setOrUnset(values), {
          returnDocument: "after",
          runValidators: true,
        })
      : await ProductCollection.create(values);
    if (!saved) throw new HttpError(404, "That collection no longer exists.");
    await Product.updateMany({ collections: saved._id }, { $pull: { collections: saved._id } });
    await Product.updateMany({ _id: trusted({ $in: values.products }) }, { $addToSet: { collections: saved._id } });
    await log(
      key ? "collection.update" : "collection.create",
      { type: "collection", id: String(saved._id), label: d.name },
      { before: snapshot(before), after: snapshot(values) },
    );
    updateTag(TAGS.collections);
    return { ok: true, data: { id: String(saved._id) } };
  });
}

export async function deleteCollectionAction(id: string): Promise<AdminResult> {
  return guarded("catalog:edit", async ({ log }) => {
    const key = parse(objectId, id);
    const c = await ProductCollection.findByIdAndDelete(key).lean();
    await Product.updateMany({ collections: key }, { $pull: { collections: key } });
    await log("collection.delete", { type: "collection", id, label: c?.name }, { before: snapshot(c) });
    updateTag(TAGS.collections);
    return { ok: true, message: "Collection deleted." };
  });
}
