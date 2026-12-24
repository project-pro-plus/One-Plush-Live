import { Suspense } from "react";
import Link from "next/link";
import { trusted } from "mongoose";
import {
  Badge,
  Empty,
  FilterBar,
  FilterField,
  PageHeader,
  PageLoading,
  Pager,
  Stat,
  Table,
  control,
  one,
  pageOf,
  td,
  when,
} from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { lkMidnight } from "@/lib/admin/stats";
import { formatCents } from "@/lib/format";
import { PAYMENT_STATUS_LABEL } from "@/lib/orders/status";
import { Order, Payment, PAYMENT_STATUSES } from "@/models/Order";

export const metadata = { title: "Payments" };
const SIZE = 50;

export default function PaymentsPage(props: PageProps<"/admin/payments">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <PaymentsContent {...props} />
    </Suspense>
  );
}

async function PaymentsContent({ searchParams }: PageProps<"/admin/payments">) {
  await openPage("payments:view");
  const sp = await searchParams;
  const tab = one(sp.tab) || "payhere";
  const status = one(sp.status);
  const q = one(sp.q).trim().slice(0, 40);
  const page = pageOf(sp.page);
  const since = lkMidnight(30);

  // Reconciliation, last 30 days: what PayHere confirmed vs. what the orders say.
  const [paidOnline, payhereOk, problems, codOpen, bankOpen] = await Promise.all([
    Order.aggregate<{ n: number; cents: number }>([
      { $match: { "payment.method": "payhere", "payment.paidAt": { $gte: since } } },
      { $group: { _id: null, n: { $sum: 1 }, cents: { $sum: "$pricing.totalCents" } } },
    ]),
    Payment.aggregate<{ n: number; cents: number }>([
      { $match: { statusCode: 2, md5Verified: true, amountMatched: { $ne: false }, receivedAt: { $gte: since } } },
      { $group: { _id: "$order", cents: { $first: "$amountCents" } } },
      { $group: { _id: null, n: { $sum: 1 }, cents: { $sum: "$cents" } } },
    ]),
    Payment.countDocuments({
      receivedAt: trusted({ $gte: since }),
      $or: [{ md5Verified: false }, { amountMatched: false }],
    }),
    Order.aggregate<{ n: number; cents: number }>([
      {
        $match: {
          "payment.method": "cod",
          "payment.status": { $ne: "paid" },
          status: { $in: ["handed_to_courier", "out_for_delivery", "delivered"] },
        },
      },
      { $group: { _id: null, n: { $sum: 1 }, cents: { $sum: "$pricing.totalCents" } } },
    ]),
    Order.countDocuments({ "payment.method": "bank_transfer", status: "pending_payment" }),
  ]);

  let table: React.ReactNode;
  let total = 0;
  if (tab === "payhere") {
    const match: Record<string, unknown> = {};
    if ((PAYMENT_STATUSES as readonly string[]).includes(status)) match.status = status;
    if (status === "unverified") match.$or = [{ md5Verified: false }, { amountMatched: false }];
    if (q) match.orderNumber = trusted({ $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" });
    const [rows, n] = await Promise.all([
      Payment.find(match)
        .sort({ receivedAt: -1 })
        .skip((page - 1) * SIZE)
        .limit(SIZE)
        .lean(),
      Payment.countDocuments(match),
    ]);
    total = n;
    table = rows.length ? (
      <Table head={["Received", "Order", "PayHere ID", "Status", "Method", "Amount", "Checks"]}>
        {rows.map((r) => (
          <tr key={String(r._id)}>
            <td className={`${td} whitespace-nowrap`}>{when(r.receivedAt)}</td>
            <td className={td}>
              {r.order ? (
                <Link className="font-medium tabular-nums hover:underline" href={`/admin/orders/${r.order}`}>
                  {r.orderNumber}
                </Link>
              ) : (
                (r.orderNumber ?? "—")
              )}
            </td>
            <td className={`${td} tabular-nums`}>{r.paymentId ?? "—"}</td>
            <td className={td}>{r.status ? PAYMENT_STATUS_LABEL[r.status] : r.statusCode}</td>
            <td className={td}>
              {r.method ?? "—"}
              {r.cardMask && <p className="text-xs text-taupe-strong">{r.cardMask}</p>}
            </td>
            <td className={`${td} whitespace-nowrap tabular-nums`}>
              {r.amountCents != null ? formatCents(r.amountCents) : "—"}{" "}
              {r.currency && r.currency !== "LKR" && r.currency}
            </td>
            <td className={td}>
              {r.md5Verified ? <Badge tone="good">Signature ✓</Badge> : <Badge tone="bad">Signature ✗</Badge>}{" "}
              {r.amountMatched === false && <Badge tone="bad">Amount ✗</Badge>}
            </td>
          </tr>
        ))}
      </Table>
    ) : (
      <Empty>No PayHere messages yet.</Empty>
    );
  } else {
    const match: Record<string, unknown> =
      tab === "cod"
        ? {
            "payment.method": "cod",
            "payment.status": trusted({ $ne: "paid" }),
            status: trusted({ $in: ["processing", "packed", "handed_to_courier", "out_for_delivery", "delivered"] }),
          }
        : { "payment.method": "bank_transfer", status: "pending_payment" };
    const [rows, n] = await Promise.all([
      Order.find(match)
        .sort({ placedAt: 1 })
        .skip((page - 1) * SIZE)
        .limit(SIZE)
        .select("orderNumber placedAt customer pricing.totalCents status stockReservedUntil")
        .lean(),
      Order.countDocuments(match),
    ]);
    total = n;
    table = rows.length ? (
      <Table head={["Order", "Customer", "Amount", tab === "cod" ? "Status" : "Hold ends"]}>
        {rows.map((r) => (
          <tr key={String(r._id)}>
            <td className={td}>
              <Link className="font-medium tabular-nums hover:underline" href={`/admin/orders/${r._id}`}>
                {r.orderNumber}
              </Link>
              <p className="text-xs text-taupe-strong">{when(r.placedAt)}</p>
            </td>
            <td className={td}>
              {r.customer!.firstName} {r.customer!.lastName}
              <p className="text-xs text-taupe-strong">{r.customer!.phone}</p>
            </td>
            <td className={`${td} tabular-nums`}>{formatCents(r.pricing!.totalCents)}</td>
            <td className={td}>
              {tab === "cod" ? r.status.replaceAll("_", " ") : r.stockReservedUntil ? when(r.stockReservedUntil) : "—"}
            </td>
          </tr>
        ))}
      </Table>
    ) : (
      <Empty>{tab === "cod" ? "No cash waiting to be collected." : "No transfers waiting."}</Empty>
    );
  }

  const online = paidOnline[0] ?? { n: 0, cents: 0 };
  const confirmed = payhereOk[0] ?? { n: 0, cents: 0 };
  const tabs = [
    { id: "payhere", label: "PayHere log" },
    { id: "cod", label: `Cash to collect (${codOpen[0]?.n ?? 0})` },
    { id: "bank", label: `Transfers waiting (${bankOpen})` },
  ];
  return (
    <>
      <PageHeader
        title="Payments"
        description="Every PayHere message is checked (signature and amount) before an order is marked paid."
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Paid online · 30 days" value={formatCents(online.cents)} note={`${online.n} orders`} />
        <Stat
          label="Confirmed by PayHere"
          value={formatCents(confirmed.cents)}
          note={confirmed.cents === online.cents ? "Matches the orders ✓" : "Differs from the orders — check below"}
        />
        <Stat
          label="Cash with the courier"
          value={formatCents(codOpen[0]?.cents ?? 0)}
          note={`${codOpen[0]?.n ?? 0} sent, not yet collected`}
        />
        <Stat
          label="Failed checks · 30 days"
          value={problems}
          note={problems ? "Messages that were ignored" : "None"}
        />
      </div>
      <nav aria-label="Payment lists" className="mb-5 flex gap-1 border-b border-line">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={`/admin/payments?tab=${t.id}`}
            aria-current={tab === t.id ? "page" : undefined}
            className="-mb-px border-b-2 border-transparent px-4 py-2.5 text-sm text-taupe-strong hover:text-ink aria-[current=page]:border-ink aria-[current=page]:text-ink"
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {tab === "payhere" && (
        <FilterBar>
          <input type="hidden" name="tab" value="payhere" />
          <FilterField label="Order no.">
            <input name="q" defaultValue={q} className={control} />
          </FilterField>
          <FilterField label="Status">
            <select name="status" defaultValue={status} className={control}>
              <option value="">Any</option>
              <option value="unverified">Failed checks</option>
              {PAYMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {PAYMENT_STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </FilterField>
        </FilterBar>
      )}
      {table}
      <Pager page={page} pages={Math.ceil(total / SIZE)} params={sp} path="/admin/payments" />
    </>
  );
}
