"use server";

import { after } from "next/server";
import { updateTag } from "next/cache";
import { z } from "zod";
import { guarded, parse } from "@/lib/admin/action";
import { int, objectId, text } from "@/lib/admin/fields";
import type { AdminResult } from "@/lib/admin/types";
import { sendRestockAlerts } from "@/lib/alerts/restock";
import { TAGS } from "@/lib/catalog/tags";
import { connectDb } from "@/lib/db/connect";
import { HttpError } from "@/lib/security/http";
import { InventoryLog, Product } from "@/models";

const adjustInput = z.strictObject({
  product: objectId,
  sku: z.string().trim().toUpperCase().min(2).max(40),
  mode: z.enum(["add", "remove", "set"]),
  qty: int(0, 1_000_000),
  reason: z.enum(["received", "returned", "damaged", "correction", "stocktake"]),
  note: text(300).default(""),
});

/** Changes one variant's stock and logs why. Stock can never go below what unpaid orders are holding. */
export async function adjustStockAction(input: unknown): Promise<AdminResult<{ stock: number }>> {
  return guarded("inventory:edit", async ({ actor, log }) => {
    const d = parse(adjustInput, input);
    if (d.mode !== "set" && d.qty === 0)
      return { ok: false, error: "Enter a quantity.", fields: { qty: "Enter a quantity" } };
    const conn = await connectDb();
    let result = { stock: 0, slug: "", restocked: false, variantId: "", title: "" };
    await conn.connection.transaction(async (session) => {
      const p = await Product.findOne({ _id: d.product, "variants.sku": d.sku }).session(session);
      if (!p) throw new HttpError(404, "That product or SKU no longer exists.");
      const v = p.variants.find((x) => x.sku === d.sku)!;
      const before = v.stock;
      const next = d.mode === "add" ? before + d.qty : d.mode === "remove" ? before - d.qty : d.qty;
      if (next < 0) throw new HttpError(400, `Only ${before} in stock.`);
      if (next < v.reserved)
        throw new HttpError(409, `${v.reserved} are held by unpaid orders, so stock can’t go below ${v.reserved}.`);
      v.stock = next;
      await p.save({ session });
      await InventoryLog.create(
        [
          {
            product: p._id,
            sku: d.sku,
            delta: next - before,
            before,
            after: next,
            reason: d.reason,
            by: actor.id,
            note: d.note || undefined,
          },
        ],
        { session },
      );
      result = {
        stock: next,
        slug: p.slug,
        restocked: before - v.reserved <= 0 && next - v.reserved > 0,
        variantId: String((v as unknown as { _id: unknown })._id),
        title: p.title,
      };
    });
    await log(
      "inventory.adjust",
      { type: "product", id: d.product, label: `${result.title} · ${d.sku}` },
      { after: { mode: d.mode, qty: d.qty, reason: d.reason, stock: result.stock } },
    );
    updateTag(TAGS.products);
    updateTag(TAGS.product(result.slug));
    if (result.restocked) after(() => sendRestockAlerts(d.product, [result.variantId]));
    return { ok: true, message: `${d.sku} now has ${result.stock} in stock.`, data: { stock: result.stock } };
  });
}
