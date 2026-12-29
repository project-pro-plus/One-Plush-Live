/**
 * Creates the usual variant attributes (Color, Size (ml), Size (g), Pack, Scent) and copies the
 * filter values of older products to the new format.
 *
 *   npm run attributes                shows what would change, writes nothing
 *   npm run attributes -- --apply     saves it (a copy goes to .backups/ first)
 *
 * An attribute that already exists is left as it is. The old single "Size" is split into ml and g,
 * then removed if nothing in it is left over. Products only gain a field. Safe to run again.
 */
import { mkdir, writeFile } from "node:fs/promises";
import mongoose from "mongoose";
import { BSON } from "mongodb";
import { filterValuesOf } from "@/lib/catalog/filter-values";
import { sizeKeyFor } from "@/lib/catalog/variant-types";
import { dbName } from "@/lib/config/app";
import { usualTypes } from "./usual-types";

const APPLY = process.argv.includes("--apply");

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
  const old = await products.find({ filterValues: { $exists: false } }).toArray();
  if (old.length) console.log(`~ ${old.length} products: copy their filter values`);
  if (!add.length && !dropSize && !old.length) return console.log("Nothing to change.");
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
          filter: { _id: p._id, filterValues: { $exists: false } },
          update: { $set: { filterValues: filterValuesOf(p as Parameters<typeof filterValuesOf>[0]) } },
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
