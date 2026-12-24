import { connection, type NextRequest } from "next/server";
import { requireStaff } from "@/lib/auth/guards";
import { csvResponse, toCsv } from "@/lib/admin/csv";
import { productMatch } from "@/lib/admin/products";
import { connectDb } from "@/lib/db/connect";
import { errorResponse } from "@/lib/security/http";
import { Brand, Category, Product } from "@/models";

/** Products as CSV, one row per variant, in the same columns the import reads. */
export async function GET(req: NextRequest) {
  await connection(); // per request only: never run at build time
  try {
    const actor = await requireStaff("products:view");
    await connectDb();
    const sp = req.nextUrl.searchParams;
    const f = {
      q: sp.get("q") ?? "",
      status: sp.get("status") ?? "",
      brand: sp.get("brand") ?? "",
      cat: sp.get("cat") ?? "",
      stock: sp.get("stock") ?? "",
    };
    const withCost = actor.role === "super_admin" || actor.role === "admin" || actor.role === "manager";
    const [products, brands, cats] = await Promise.all([
      Product.find(productMatch(f))
        .select(withCost ? "+variants.costCents" : "")
        .sort({ slug: 1 })
        .limit(20_000)
        .lean(),
      Brand.find().select("slug").lean(),
      Category.find().select("path").lean(),
    ]);
    const brandSlug = new Map(brands.map((b) => [String(b._id), b.slug]));
    const catPath = new Map(cats.map((c) => [String(c._id), c.path]));
    const rs = (c: number | null | undefined) => (c == null ? "" : (c / 100).toFixed(2));
    const rows = products.flatMap((p) =>
      p.variants.map((v) => [
        p.slug,
        p.title,
        brandSlug.get(String(p.brand)) ?? "",
        catPath.get(String(p.primaryCategory)) ?? "",
        p.status,
        v.sku,
        v.name ?? "",
        v.shade?.name ?? "",
        v.shade?.hex ?? "",
        v.size ?? "",
        rs(v.priceCents),
        rs(v.compareAtCents),
        withCost ? rs(v.costCents) : "",
        v.stock,
        v.weightGrams ?? "",
        p.availability,
      ]),
    );
    const header = [
      "slug",
      "title",
      "brand_slug",
      "category_path",
      "status",
      "sku",
      "variant_name",
      "shade_name",
      "shade_hex",
      "size",
      "price",
      "compare_at",
      "cost",
      "stock",
      "weight_g",
      "availability",
    ];
    const day = new Date().toISOString().slice(0, 10);
    return csvResponse(`oneplush-products-${day}.csv`, toCsv(header, rows));
  } catch (err) {
    return errorResponse(err);
  }
}
