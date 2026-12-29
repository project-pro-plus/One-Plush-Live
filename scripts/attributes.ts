/**
 * Creates the usual variant attributes (Color, Size (ml), Size (g), Pack, Scent) and
 * moves older products onto the new variant and filter attributes.
 *
 *   npm run attributes                shows what would change, writes nothing
 *   npm run attributes -- --apply     saves it (a copy goes to .backups/ first)
 *
 * An attribute that already exists is left as it is. The old single "Size" is split into ml and g,
 * then removed if nothing in it is left over. Safe to run again.
 */
import { mkdir, writeFile } from "node:fs/promises";
import mongoose from "mongoose";
import { BSON } from "mongodb";
import { repeatsChoices, type UsingProduct } from "@/lib/admin/attribute-usage";
import { filterValuesOf } from "@/lib/catalog/filter-values";
import { sizeKeyFor, toOptions, typesOf, valuesOf, withUnit } from "@/lib/catalog/variant-types";
import { dbName } from "@/lib/config/app";
import { usualTypes } from "./usual-types";

const APPLY = process.argv.includes("--apply");

/** The product's variant types and filter values, and every variant's choices, in the new fields. */
function moved(p: UsingProduct) {
  const types = typesOf(p);
  const $set: Record<string, unknown> = { variantTypes: types, filterValues: filterValuesOf(p) };
  const $unset: Record<string, ""> = {};
  p.variants.forEach((v, i) => {
    const values = valuesOf(v, types);
    if (types.includes("size-ml")) values["size-ml"] = withUnit(values["size-ml"], "ml");
    if (types.includes("size-g")) values["size-g"] = withUnit(values["size-g"], "g");
    const { options, size } = toOptions(values, types);
    $set[`variants.${i}.options`] = options;
    if (size) $set[`variants.${i}.size`] = size;
    if (repeatsChoices(v)) $unset[`variants.${i}.name`] = "";
  });
  return Object.keys($unset).length ? { $set, $unset } : { $set };
}

async function main() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is missing in .env");
  await mongoose.connect(process.env.MONGODB_URI, { dbName: dbName() });
  const col = mongoose.connection.db!.collection("attributes");
  const attributes = await col.find().toArray();
  console.log(`Database: ${dbName()}`);

  const size = attributes.find((a) => a.key === "size");
  const sizes: string[] = (size?.values ?? []).map((v: { label: string }) => v.label);
  const leftOver = sizes.filter((s) => sizeKeyFor([s]) === "size");
  const first = Math.max(-1, ...attributes.map((a) => a.position ?? 0)) + 1;
  const now = new Date();
  const add = usualTypes(sizes)
    .filter((t) => !attributes.some((a) => a.key === t.key))
    .map((t, i) => ({ ...t, position: first + i, createdAt: now, updatedAt: now }));

  for (const t of add) console.log(`+ ${t.name}: ${t.values.map((v) => v.label).join(", ")}`);
  const dropSize = !!size && !leftOver.length;
  if (dropSize) console.log("- Size: every value is now in Size (ml) or Size (g)");
  else if (size) console.log(`  Size stays, for: ${leftOver.join(", ")}`);
  const products = mongoose.connection.db!.collection("products");
  const old = await products
    .find({ $or: [{ filterValues: { $exists: false } }, { variantTypes: { $exists: false } }] })
    .toArray();
  if (old.length) console.log(`~ ${old.length} products: move to the new attributes`);
  if (!add.length && !dropSize && !old.length) return console.log("Nothing to change.");
  for (const p of old as unknown as UsingProduct[])
    console.log(`    ${p.title}: ${typesOf(p).join(" + ") || "no choices"}`);
  if (!APPLY) return console.log("Nothing was written. Add --apply to save.");

  await mkdir(".backups", { recursive: true });
  const file = `.backups/attributes-${now.toISOString().replace(/[:.]/g, "-")}.json`;
  await writeFile(file, BSON.EJSON.stringify({ attributes, products: old }, { relaxed: false }));
  console.log(`Backup: ${file}`);
  if (add.length) await col.insertMany(add);
  if (dropSize) await col.deleteOne({ _id: size._id });
  if (old.length)
    await products.bulkWrite(
      old.map((p) => ({
        updateOne: {
          // Only if nobody edited the product since it was read.
          filter: { _id: p._id, updatedAt: p.updatedAt },
          update: moved(p as unknown as UsingProduct),
        },
      })),
    );
  console.log("Done.");
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
