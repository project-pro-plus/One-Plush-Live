import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import Link from "next/link";
import { StockAdjust } from "@/components/admin/stock-adjust";
import {
  Badge,
  ButtonLink,
  Empty,
  FilterBar,
  FilterField,
  PageHeader,
  Pager,
  Table,
  control,
  one,
  pageOf,
  td,
} from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { Product } from "@/models";
import { trusted } from "mongoose";

export const metadata = { title: "Inventory" };

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const SIZE = 60;

export default function InventoryPage(props: PageProps<"/admin/inventory">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <InventoryPageContent {...props} />
    </Suspense>
  );
}

async function InventoryPageContent({ searchParams }: PageProps<"/admin/inventory">) {
  await openPage("inventory:edit");
  const sp = await searchParams;
  const q = one(sp.q).slice(0, 60);
  const level = one(sp.level);
  const page = pageOf(sp.page);
  const match: Record<string, unknown> = { status: trusted({ $ne: "archived" }) };
  if (q) {
    const rx = trusted({ $regex: esc(q), $options: "i" });
    match.$or = [{ title: rx }, { brandName: rx }, { "variants.sku": rx }, { "variants.barcode": rx }];
  }
  const avail = { $subtract: ["$variants.stock", "$variants.reserved"] };
  const levelMatch =
    level === "out"
      ? [{ $match: { $expr: { $lte: [avail, 0] } } }]
      : level === "low"
        ? [{ $match: { $expr: { $and: [{ $gt: [avail, 0] }, { $lte: [avail, "$variants.lowStockThreshold"] }] } } }]
        : [];
  const [out] = await Product.aggregate<{
    rows: {
      _id: unknown;
      title: string;
      brandName: string;
      availability: string;
      variants: {
        sku: string;
        name?: string;
        shade?: { name?: string };
        size?: string;
        stock: number;
        reserved: number;
        lowStockThreshold: number;
        active: boolean;
      };
    }[];
    total: { n: number }[];
  }>([
    { $match: match },
    { $unwind: "$variants" },
    ...(q
      ? [
          {
            $match: {
              $or: [
                { title: { $regex: esc(q), $options: "i" } },
                { brandName: { $regex: esc(q), $options: "i" } },
                { "variants.sku": { $regex: esc(q), $options: "i" } },
              ],
            },
          },
        ]
      : []),
    ...levelMatch,
    {
      $facet: {
        rows: [
          { $sort: { title: 1, "variants.position": 1 } },
          { $skip: (page - 1) * SIZE },
          { $limit: SIZE },
          { $project: { title: 1, brandName: 1, availability: 1, variants: 1 } },
        ],
        total: [{ $count: "n" }],
      },
    },
  ]);
  const total = out.total[0]?.n ?? 0;
  return (
    <>
      <PageHeader
        title="Inventory"
        description={`${total} variant${total === 1 ? "" : "s"}. “Held” is stock waiting on unpaid orders.`}
        actions={
          <ButtonLink variant="outline" href="/admin/inventory/history">
            Stock history
          </ButtonLink>
        }
      />
      <FilterBar>
        <FilterField label="Search">
          <input name="q" defaultValue={q} placeholder="Product or SKU" className={control} />
        </FilterField>
        <FilterField label="Level">
          <select name="level" defaultValue={level} className={control}>
            <option value="">All</option>
            <option value="low">Low</option>
            <option value="out">Sold out</option>
          </select>
        </FilterField>
      </FilterBar>
      {out.rows.length ? (
        <Table head={["Product", "SKU", "In stock", "Held", "Available", ""]}>
          {out.rows.map((r) => {
            const v = r.variants;
            const available = v.stock - v.reserved;
            const label = v.name || [v.shade?.name, v.size].filter(Boolean).join(" · ");
            return (
              <tr key={`${r._id}-${v.sku}`}>
                <td className={td}>
                  <Link href={`/admin/products/${r._id}`} className="font-medium hover:underline">
                    {r.title}
                  </Link>
                  <p className="text-xs text-taupe-strong">
                    {r.brandName}
                    {label && ` · ${label}`}
                    {!v.active && " · off sale"}
                  </p>
                </td>
                <td className={`${td} font-mono text-xs`}>{v.sku}</td>
                <td className={td}>{v.stock}</td>
                <td className={td}>{v.reserved || "—"}</td>
                <td className={td}>
                  {available <= 0 ? (
                    <Badge tone={r.availability === "preorder" ? "warn" : "bad"}>
                      {r.availability === "preorder" ? "Pre-order" : "Sold out"}
                    </Badge>
                  ) : available <= v.lowStockThreshold ? (
                    <Badge tone="warn">{available} · low</Badge>
                  ) : (
                    available
                  )}
                </td>
                <td className={td}>
                  <StockAdjust product={String(r._id)} sku={v.sku} stock={v.stock} />
                </td>
              </tr>
            );
          })}
        </Table>
      ) : (
        <Empty>Nothing matches.</Empty>
      )}
      <Pager page={page} pages={Math.max(1, Math.ceil(total / SIZE))} params={sp} path="/admin/inventory" />
    </>
  );
}
