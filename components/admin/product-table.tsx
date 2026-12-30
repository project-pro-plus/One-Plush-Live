"use client";

import Link from "next/link";
import { useState } from "react";
import { cn } from "cn";
import { Btn, Notice, useAdminAction } from "@/components/admin/form";
import { Badge, Table, td } from "@/components/admin/ui";
import { control } from "@/components/admin/ui-classes";
import { alertDialog, confirmDialog } from "@/components/ui/confirm-dialog";
import { bulkProductsAction, importProductsAction, purgeProductsAction } from "@/lib/actions/admin/products";
import { formatCents } from "@/lib/format";

export type ProductRow = {
  id: string;
  title: string;
  brand: string;
  status: "draft" | "active" | "archived";
  priceCents: number;
  priceVaries: boolean;
  available: number;
  variants: number;
  preorder: boolean;
  image: string | null;
};

const STATUS_TONE = { active: "good", draft: "neutral", archived: "warn" } as const;

export function ProductTable({ rows }: { rows: ProductRow[] }) {
  const [sel, setSel] = useState<string[]>([]);
  const [op, setOp] = useState("status:active");
  const [percent, setPercent] = useState("-10");
  const bulk = useAdminAction(bulkProductsAction);
  const purge = useAdminAction(purgeProductsAction);
  const all = rows.length > 0 && sel.length === rows.length;
  const apply = () => {
    const [kind, arg] = op.split(":");
    const payload =
      kind === "status"
        ? { kind, status: arg }
        : kind === "flag"
          ? { kind, flag: arg.replace(/[+-]$/, ""), on: arg.endsWith("+") }
          : kind === "price"
            ? { kind, percent: Number(percent) }
            : { kind, mode: arg };
    bulk.run({ ids: sel, op: payload }, (r) => r.ok && setSel([]));
  };
  const n = (k: number) => `${k} product${k === 1 ? "" : "s"}`;
  const purgeSelected = async () => {
    const names = rows.filter((r) => sel.includes(r.id)).map((r) => r.title);
    const ok = await confirmDialog({
      tone: "danger",
      title: `Delete ${n(sel.length)}?`,
      message: (
        <>
          <p>
            This can’t be undone. Their reviews and stock alerts are deleted too, and they are taken out of bags,
            wishlists, collections and promotions. Past orders keep their own copy of what was bought.
          </p>
          <ul className="mt-3 max-h-36 list-disc overflow-auto pl-5 text-ink">
            {names.slice(0, 20).map((t, i) => (
              <li key={i}>{t}</li>
            ))}
            {names.length > 20 && <li className="list-none text-taupe-strong">and {names.length - 20} more…</li>}
          </ul>
          <p className="mt-3">To hide a product but keep it, archive it instead.</p>
        </>
      ),
      typeToConfirm: "DELETE",
      confirmLabel: "Delete",
    });
    if (ok) purge.run({ ids: sel }, (r) => r.ok && setSel([]));
  };
  return (
    <>
      <div className="mb-3 flex min-h-10 flex-wrap items-center gap-2" aria-live="polite">
        {sel.length > 0 && (
          <>
            <span className="text-sm">{sel.length} selected</span>
            <select
              aria-label="Bulk change"
              className={cn(control, "w-auto")}
              value={op}
              onChange={(e) => setOp(e.target.value)}
            >
              <option value="status:active">Make active</option>
              <option value="status:draft">Make draft</option>
              <option value="status:archived">Archive</option>
              <option value="flag:featured+">Mark featured</option>
              <option value="flag:featured-">Unmark featured</option>
              <option value="flag:bestSeller+">Mark best seller</option>
              <option value="flag:bestSeller-">Unmark best seller</option>
              <option value="flag:newArrival+">Mark new arrival</option>
              <option value="flag:newArrival-">Unmark new arrival</option>
              <option value="price:">Change prices by %</option>
              <option value="compareAt:keep_current_as_was">Use current price as “was” price</option>
              <option value="compareAt:clear">Remove “was” prices</option>
            </select>
            {op === "price:" && (
              <input
                aria-label="Percent"
                className={cn(control, "w-24")}
                type="number"
                min={-90}
                max={500}
                value={percent}
                onChange={(e) => setPercent(e.target.value)}
              />
            )}
            <Btn
              pending={bulk.pending}
              onClick={async () =>
                op !== "price:" ||
                (await confirmDialog({
                  title: `Change ${n(sel.length)}’ prices by ${percent}%?`,
                  message: "Every variant’s price changes, rounded to the rupee.",
                  confirmLabel: "Change prices",
                }))
                  ? apply()
                  : undefined
              }
            >
              Apply
            </Btn>
            <Btn variant="danger" pending={purge.pending} onClick={purgeSelected} className="ml-auto">
              Delete
            </Btn>
            <Btn variant="ghost" onClick={() => setSel([])}>
              Clear
            </Btn>
          </>
        )}
      </div>
      <Notice result={bulk.result} />
      <Notice result={purge.result} />
      <Table
        className="mt-3"
        head={[
          <input
            key="all"
            type="checkbox"
            aria-label="Select all"
            className="size-4 accent-ink"
            checked={all}
            onChange={(e) => setSel(e.target.checked ? rows.map((r) => r.id) : [])}
          />,
          "Product",
          "Price",
          "Stock",
          "Status",
        ]}
      >
        {rows.map((r) => (
          <tr key={r.id} className="hover:bg-cream/50">
            <td className={`${td} w-10`}>
              <input
                type="checkbox"
                aria-label={`Select ${r.title}`}
                className="size-4 accent-ink"
                checked={sel.includes(r.id)}
                onChange={(e) => setSel(e.target.checked ? [...sel, r.id] : sel.filter((x) => x !== r.id))}
              />
            </td>
            <td className={td}>
              <div className="flex items-center gap-3">
                <span
                  className="size-11 shrink-0 bg-sand bg-cover bg-center"
                  style={r.image ? { backgroundImage: `url(${r.image})` } : undefined}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <Link href={`/admin/products/${r.id}`} className="font-medium hover:underline">
                    {r.title}
                  </Link>
                  <p className="text-xs text-taupe-strong">
                    {r.brand} · {r.variants} variant{r.variants === 1 ? "" : "s"}
                  </p>
                </div>
              </div>
            </td>
            <td className={`${td} whitespace-nowrap`}>
              {r.priceVaries && "From "}
              {formatCents(r.priceCents)}
            </td>
            <td className={td}>
              {r.preorder ? (
                <Badge tone="warn">Pre-order</Badge>
              ) : r.available <= 0 ? (
                <Badge tone="bad">Sold out</Badge>
              ) : (
                r.available
              )}
            </td>
            <td className={td}>
              <Badge tone={STATUS_TONE[r.status]}>{r.status}</Badge>
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}

export function ImportCsv() {
  const imp = useAdminAction(importProductsAction);
  return (
    <details className="mb-6 border border-line bg-white p-4 text-sm">
      <summary className="cursor-pointer font-medium">Import or update from a spreadsheet (CSV)</summary>
      <p className="mt-3 text-taupe-strong">
        One row per variant. Columns:{" "}
        <code>
          slug, title, brand_slug, category_path, status, sku, variant_name, color_name, color_hex, size, price,
          compare_at, cost, stock, availability
        </code>
        . Existing products are matched by <code>slug</code> and their variants by <code>sku</code>; new products are
        created as drafts. Tip: export first, edit, then import.
      </p>
      <input
        type="file"
        accept=".csv,text/csv"
        className="mt-3 block text-sm"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          if (file.size > 5_000_000) {
            e.target.value = "";
            return alertDialog({ title: "That file is too large", message: "Choose a CSV file of 5 MB or less." });
          }
          imp.run(await file.text());
          e.target.value = "";
        }}
      />
      {imp.pending && <p className="mt-2 text-taupe-strong">Importing…</p>}
      <div className="mt-3">
        <Notice result={imp.result} />
      </div>
      {imp.result?.ok && imp.result.data?.errors.length ? (
        <ul className="mt-2 list-disc pl-5 text-xs text-danger">
          {imp.result.data.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      ) : null}
    </details>
  );
}
