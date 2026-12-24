import "server-only";
import { trusted, type PipelineStage } from "mongoose";
import { variantUrl } from "@/lib/media/url";
import { Product } from "@/models";

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export type ProductFilter = { q: string; status: string; brand: string; cat: string; stock: string };

/** The admin product list query (search, status, brand, category, stock level). */
export function productMatch(f: ProductFilter): Record<string, unknown> {
  const m: Record<string, unknown> = {};
  if (["draft", "active", "archived"].includes(f.status)) m.status = f.status;
  if (/^[a-f0-9]{24}$/.test(f.brand)) m.brand = f.brand;
  if (f.cat) m.categoryPaths = f.cat;
  if (f.q) {
    const rx = trusted({ $regex: esc(f.q.slice(0, 60)), $options: "i" });
    m.$or = [{ title: rx }, { slug: rx }, { brandName: rx }, { "variants.sku": rx }, { "variants.barcode": rx }];
  }
  if (f.stock === "out") m.inStock = false;
  if (f.stock === "preorder") m.availability = "preorder";
  return m;
}

export async function listProducts(f: ProductFilter, page: number, size = 50) {
  const match = productMatch(f);
  const low: PipelineStage[] =
    f.stock === "low"
      ? [
          {
            $match: {
              $expr: {
                $anyElementTrue: {
                  $map: {
                    input: "$variants",
                    as: "v",
                    in: {
                      $and: [
                        "$$v.active",
                        { $lte: [{ $subtract: ["$$v.stock", "$$v.reserved"] }, "$$v.lowStockThreshold"] },
                      ],
                    },
                  },
                },
              },
            },
          },
        ]
      : [];
  type V = { priceCents: number; stock: number; reserved: number; lowStockThreshold: number; active: boolean };
  type Row = {
    _id: unknown;
    title: string;
    brandName: string;
    status: "draft" | "active" | "archived";
    availability: string;
    images?: { key: string; widths: number[] }[];
    variants: V[];
  };
  const [out] = await Product.aggregate<{ rows: Row[]; total: { n: number }[] }>([
    { $match: match },
    ...low,
    {
      $facet: {
        rows: [
          { $sort: { updatedAt: -1, _id: 1 } },
          { $skip: (page - 1) * size },
          { $limit: size },
          {
            $project: {
              title: 1,
              brandName: 1,
              status: 1,
              availability: 1,
              images: { $slice: ["$images", 1] },
              variants: { sku: 1, priceCents: 1, stock: 1, reserved: 1, lowStockThreshold: 1, active: 1 },
            },
          },
        ],
        total: [{ $count: "n" }],
      },
    },
  ]);
  const rows = out.rows.map((p) => {
    const act = p.variants.filter((v) => v.active);
    const vs = act.length ? act : p.variants;
    const prices = vs.map((v) => v.priceCents);
    const available = vs.reduce((n, v) => n + Math.max(0, v.stock - v.reserved), 0);
    const img = p.images?.[0];
    return {
      id: String(p._id),
      title: p.title,
      brand: p.brandName,
      status: p.status,
      priceCents: Math.min(...prices),
      priceVaries: new Set(prices).size > 1,
      available,
      variants: p.variants.length,
      low: vs.some((v) => v.stock - v.reserved <= v.lowStockThreshold),
      preorder: p.availability === "preorder",
      image: img ? variantUrl(img.key, img.widths.find((w) => w >= 128) ?? img.widths.at(-1)!) : null,
    };
  });
  const total = out.total[0]?.n ?? 0;
  return { rows, total, pages: Math.max(1, Math.ceil(total / size)) };
}
