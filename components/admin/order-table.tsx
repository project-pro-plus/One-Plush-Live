"use client";

import Link from "next/link";
import { useState } from "react";
import { Printer } from "lucide-react";
import { OrderStatusBadge, PaymentBadge } from "@/components/admin/order-badges";
import { Badge, Table, td } from "@/components/admin/ui";
import { formatCents } from "@/lib/format";
import type { OrderStatus } from "@/lib/orders/status";
import type { OrderDoc } from "@/models/Order";

export type OrderRow = {
  id: string;
  orderNumber: string;
  placedAt: string;
  customer: string;
  phone: string;
  district: string;
  items: number;
  totalCents: number;
  status: OrderStatus;
  method: string;
  payStatus: NonNullable<OrderDoc["payment"]>["status"];
  printed: boolean;
  source: string;
  waybill: string | null;
};

const when = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Colombo" }).format(
    new Date(iso),
  );

const tool =
  "inline-flex h-9 items-center gap-2 border border-ink bg-white px-3 text-xs font-medium tracking-[0.1em] uppercase hover:bg-ink hover:text-cream";

export function OrderTable({ rows, canPrint }: { rows: OrderRow[]; canPrint: boolean }) {
  const [sel, setSel] = useState<string[]>([]);
  const all = rows.length > 0 && sel.length === rows.length;
  const ids = sel.join(",");
  return (
    <>
      <div className="mb-3 flex min-h-10 flex-wrap items-center gap-2" aria-live="polite">
        {sel.length > 0 && (
          <>
            <span className="text-sm">{sel.length} selected</span>
            {canPrint && (
              <>
                <a className={tool} href={`/admin/print/invoices?ids=${ids}`} target="_blank" rel="noopener">
                  Print invoices
                </a>
                <a className={tool} href={`/admin/print/packing-slips?ids=${ids}`} target="_blank" rel="noopener">
                  Packing slips
                </a>
                <a className={tool} href={`/admin/print/labels?ids=${ids}`} target="_blank" rel="noopener">
                  Labels
                </a>
              </>
            )}
            <a className={tool} href={`/api/admin/orders/export?format=pronto&ids=${ids}`} download>
              Pronto sheet
            </a>
            <button type="button" className="text-xs text-taupe-strong underline" onClick={() => setSel([])}>
              Clear
            </button>
          </>
        )}
      </div>
      <Table
        head={[
          <input
            key="all"
            type="checkbox"
            aria-label="Select all orders on this page"
            className="size-4 accent-ink"
            checked={all}
            onChange={(e) => setSel(e.target.checked ? rows.map((r) => r.id) : [])}
          />,
          "Order",
          "Customer",
          "Total",
          "Status",
          "Payment",
          "",
        ]}
      >
        {rows.map((r) => (
          <tr key={r.id} className="hover:bg-cream/50">
            <td className={`${td} w-10`}>
              <input
                type="checkbox"
                aria-label={`Select ${r.orderNumber}`}
                className="size-4 accent-ink"
                checked={sel.includes(r.id)}
                onChange={(e) => setSel(e.target.checked ? [...sel, r.id] : sel.filter((x) => x !== r.id))}
              />
            </td>
            <td className={td}>
              <Link href={`/admin/orders/${r.id}`} className="font-medium tabular-nums hover:underline">
                {r.orderNumber}
              </Link>
              <p className="text-xs text-taupe-strong">
                {when(r.placedAt)}
                {r.source !== "web" && <> · {r.source}</>}
              </p>
            </td>
            <td className={td}>
              {r.customer}
              <p className="text-xs text-taupe-strong">
                {r.district} · {r.phone}
              </p>
            </td>
            <td className={`${td} whitespace-nowrap tabular-nums`}>
              {formatCents(r.totalCents)}
              <p className="text-xs text-taupe-strong">
                {r.items} item{r.items === 1 ? "" : "s"}
              </p>
            </td>
            <td className={td}>
              <OrderStatusBadge status={r.status} />
              {r.waybill && <p className="mt-1 text-xs text-taupe-strong tabular-nums">{r.waybill}</p>}
            </td>
            <td className={td}>
              <PaymentBadge status={r.payStatus} />
              <p className="mt-1 text-xs text-taupe-strong">{r.method}</p>
            </td>
            <td className={`${td} text-right whitespace-nowrap`}>
              {r.printed && <Badge>Printed</Badge>}
              {canPrint && (
                <a
                  href={`/admin/print/invoice/${r.id}`}
                  target="_blank"
                  rel="noopener"
                  className="ml-2 inline-grid size-9 place-items-center border border-line align-middle hover:border-ink"
                  aria-label={`Print invoice ${r.orderNumber}`}
                  title={r.printed ? "Reprint invoice" : "Print invoice"}
                >
                  <Printer className="size-4" aria-hidden="true" />
                </a>
              )}
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}
