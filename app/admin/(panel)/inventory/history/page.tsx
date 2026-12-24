import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import Link from "next/link";
import {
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
  when,
} from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { InventoryLog, Product, User } from "@/models";
import { trusted } from "mongoose";

export const metadata = { title: "Stock history" };

const REASON: Record<string, string> = {
  received: "Delivery",
  sold: "Sold",
  reserved: "Held",
  released: "Released",
  returned: "Returned",
  damaged: "Damaged",
  correction: "Correction",
  stocktake: "Stock count",
};
const SIZE = 80;

export default function StockHistoryPage(props: PageProps<"/admin/inventory/history">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <StockHistoryPageContent {...props} />
    </Suspense>
  );
}

async function StockHistoryPageContent({ searchParams }: PageProps<"/admin/inventory/history">) {
  await openPage("inventory:edit");
  const sp = await searchParams;
  const sku = one(sp.sku).toUpperCase().slice(0, 40);
  const reason = one(sp.reason);
  const page = pageOf(sp.page);
  const filter: Record<string, unknown> = {};
  if (sku) filter.sku = sku;
  if (reason in REASON) filter.reason = reason;
  const [logs, total] = await Promise.all([
    InventoryLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * SIZE)
      .limit(SIZE)
      .lean(),
    InventoryLog.countDocuments(filter),
  ]);
  const [products, users] = await Promise.all([
    Product.find({ _id: trusted({ $in: [...new Set(logs.map((l) => String(l.product)))] }) })
      .select("title")
      .lean(),
    User.find({ _id: trusted({ $in: [...new Set(logs.filter((l) => l.by).map((l) => String(l.by)))] }) })
      .select("firstName lastName")
      .lean(),
  ]);
  const title = new Map(products.map((p) => [String(p._id), p.title]));
  const who = new Map(users.map((u) => [String(u._id), `${u.firstName} ${u.lastName ?? ""}`.trim()]));
  return (
    <>
      <PageHeader title="Stock history" back={{ href: "/admin/inventory", label: "Inventory" }} />
      <FilterBar>
        <FilterField label="SKU">
          <input name="sku" defaultValue={sku} className={control} />
        </FilterField>
        <FilterField label="Reason">
          <select name="reason" defaultValue={reason} className={control}>
            <option value="">Any</option>
            {Object.entries(REASON).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </FilterField>
      </FilterBar>
      {logs.length ? (
        <Table head={["When", "Product", "SKU", "Change", "Stock", "Reason", "By"]}>
          {logs.map((l) => (
            <tr key={String(l._id)}>
              <td className={`${td} whitespace-nowrap`}>{when(l.createdAt)}</td>
              <td className={td}>
                <Link href={`/admin/products/${l.product}`} className="hover:underline">
                  {title.get(String(l.product)) ?? "Deleted product"}
                </Link>
              </td>
              <td className={`${td} font-mono text-xs`}>{l.sku}</td>
              <td className={`${td} tabular-nums ${l.delta > 0 ? "text-success" : l.delta < 0 ? "text-danger" : ""}`}>
                {l.delta > 0 ? `+${l.delta}` : l.delta}
              </td>
              <td className={`${td} tabular-nums`}>{l.after ?? "—"}</td>
              <td className={td}>
                {REASON[l.reason] ?? l.reason}
                {l.note && <p className="text-xs text-taupe-strong">{l.note}</p>}
                {l.order && (
                  <Link href={`/admin/orders/${l.order}`} className="text-xs underline">
                    Order
                  </Link>
                )}
              </td>
              <td className={td}>{l.by ? (who.get(String(l.by)) ?? "Staff") : "System"}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>No stock changes yet.</Empty>
      )}
      <Pager page={page} pages={Math.max(1, Math.ceil(total / SIZE))} params={sp} path="/admin/inventory/history" />
    </>
  );
}
