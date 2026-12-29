/**
 * Moves products to the new variant fields (December 2026).
 *
 *   npm run migrate:variants                shows what would change, writes nothing
 *   npm run migrate:variants -- --apply     adds the new fields; the old ones stay, so the old site keeps working
 *   npm run migrate:variants -- --cleanup   removes the old fields; run only once the new site is live
 *
 * Safe to run again. Anything that writes first saves products and attributes to .backups/.
 */
import { mkdir, writeFile } from "node:fs/promises";
import mongoose from "mongoose";
import { BSON, type AnyBulkWriteOperation, type Document } from "mongodb";
import { slugify } from "@/lib/admin/fields";
import { baseFrom, hasColor, type Color, type StoredPrice } from "@/lib/catalog/variant-base";
import { dbName } from "@/lib/config/app";

const APPLY = process.argv.includes("--apply");
const CLEANUP = process.argv.includes("--cleanup");
const OLD_VARIANT = ["shade", "barcode", "weightGrams", "lowStockThreshold"] as const;

type OldVariant = StoredPrice & {
  size?: string | null;
  color?: Color | null;
  _id: unknown;
  sku: string;
  active?: boolean;
  isDefault?: boolean;
  shade?: Color;
};

/** A shade with only a swatch (no name) takes the variant's name as its color name. */
function colorOf(v: OldVariant & { name?: string }): Color | undefined {
  if (hasColor(v.color)) return v.color;
  if (!hasColor(v.shade)) return undefined;
  const name = v.shade.name || v.name;
  return name ? { name: name.slice(0, 60), ...(v.shade.hex ? { hex: v.shade.hex } : {}) } : undefined;
}

const clean = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, x]) => x != null));

async function main() {
  if (APPLY && CLEANUP) throw new Error("Use --apply or --cleanup, not both.");
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is missing in .env");
  await mongoose.connect(process.env.MONGODB_URI, { dbName: dbName() });
  const db = mongoose.connection.db!;
  const products = await db.collection("products").find().toArray();
  const attributes = await db.collection("attributes").find().toArray();

  if (APPLY || CLEANUP) {
    await mkdir(".backups", { recursive: true });
    const file = `.backups/variants-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    await writeFile(file, BSON.EJSON.stringify({ products, attributes }, { relaxed: false }));
    console.log(`Backup: ${file} (${products.length} products, ${attributes.length} attributes)`);
  }

  const ops: AnyBulkWriteOperation<Document>[] = [];
  const sizes = new Map<string, string>();
  const colors = new Map<string, { label: string; hex?: string }>();
  for (const p of products) {
    const variants = p.variants as (OldVariant & { name?: string })[];
    const next = variants.map((v) => ({ ...v, color: colorOf(v) }));
    for (const v of next) {
      if (v.size) sizes.set(slugify(v.size), v.size);
      if (v.color?.name) colors.set(slugify(v.color.name), { label: v.color.name, hex: v.color.hex ?? undefined });
    }
    if (CLEANUP) {
      if (variants.some((v) => v.shade && hasColor(v.shade) && !hasColor(v.color)))
        throw new Error(`${p.slug}: a color was not copied yet. Run --apply first.`);
      const old = OLD_VARIANT.filter((k) => variants.some((v) => k in v));
      if (!old.length && !p.attributes?.shadeFamilies) continue;
      const $unset = Object.fromEntries(old.map((k) => [`variants.$[].${k}`, ""]));
      ops.push({
        updateOne: { filter: { _id: p._id }, update: { $unset: { ...$unset, "attributes.shadeFamilies": "" } } },
      });
      console.log(`${p.slug}: remove ${old.join(", ")}`);
      continue;
    }
    const $set: Record<string, unknown> = {};
    next.forEach((v, i) => {
      if (v.color && !hasColor(variants[i].color)) $set[`variants.${i}.color`] = v.color;
    });
    if (p.base?.priceCents == null) $set.base = clean(baseFrom(next));
    if (!Object.keys($set).length) continue;
    // Only if nobody edited the product since it was read.
    ops.push({ updateOne: { filter: { _id: p._id, updatedAt: p.updatedAt }, update: { $set } } });
    console.log(`${p.slug}: ${JSON.stringify($set)}`);
    const seen = new Set<string>();
    for (const v of next.filter((x) => x.active !== false)) {
      const k = `${v.size ?? ""}|${v.color?.name ?? ""}`.toLowerCase();
      if (seen.has(k)) console.log(`  ! ${v.sku}: same size and color as another variant`);
      seen.add(k);
    }
  }

  const attrOps: AnyBulkWriteOperation<Document>[] = [];
  const position = Math.max(-1, ...attributes.map((a) => a.position ?? 0)) + 1;
  const wanted = [
    { key: "size", name: "Size", values: [...sizes].map(([value, label]) => ({ value, label })) },
    { key: "color", name: "Color", values: [...colors].map(([value, c]) => clean({ value, ...c })) },
  ];
  if (CLEANUP) {
    if (attributes.some((a) => "filterable" in a))
      attrOps.push({ updateMany: { filter: {}, update: { $unset: { filterable: "" } } } });
  } else if (!attributes.some((a) => a.kind === "variant")) {
    for (const a of attributes)
      if (!a.kind)
        attrOps.push({
          updateOne: {
            filter: { _id: a._id },
            update: { $set: { kind: wanted.some((w) => w.key === a.key) ? "variant" : "filter" } },
          },
        });
    wanted.forEach((w, i) => {
      if (attributes.some((a) => a.key === w.key)) return;
      const now = new Date();
      attrOps.push({
        updateOne: {
          filter: { key: w.key },
          update: { $setOnInsert: { ...w, kind: "variant", position: position + i, createdAt: now, updatedAt: now } },
          upsert: true,
        },
      });
      console.log(`new attribute ${w.name}: ${w.values.map((v) => v.label).join(", ")}`);
    });
  }

  const lowStock = await db.collection("notifications").countDocuments({ type: "low_stock" });
  console.log(`${ops.length} products, ${attrOps.length} attribute changes. Old low-stock notifications: ${lowStock}`);
  if (!APPLY && !CLEANUP) return console.log("Nothing was written. Add --apply to save.");
  if (ops.length) {
    const r = await db.collection("products").bulkWrite(ops);
    console.log(`Products updated: ${r.modifiedCount} of ${ops.length}`);
    if (r.matchedCount < ops.length) console.log("Some products were edited meanwhile: run this again.");
  }
  if (attrOps.length) await db.collection("attributes").bulkWrite(attrOps);
  console.log("Done.");
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
