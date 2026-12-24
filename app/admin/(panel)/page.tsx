import Link from "next/link";
import { Suspense } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { SalesChart } from "@/components/admin/sales-chart";
import { Badge, Empty, Panel, Stat, Table, td, when } from "@/components/admin/ui";
import { dashboardStats } from "@/lib/admin/stats";
import { requireAdminPage } from "@/lib/auth/guards";
import { can, isStaffRole } from "@/lib/auth/rbac";
import { connectDb } from "@/lib/db/connect";
import { formatCents } from "@/lib/format";
import { PAYMENT_LABEL, STATUS_LABEL, type OrderStatus } from "@/lib/orders/status";

export const metadata = { title: "Dashboard" };

export default function AdminDashboard({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense
      fallback={
        <div aria-busy="true">
          <p className="eyebrow text-taupe-strong">Dashboard</p>
          <div className="mt-3 h-10 w-80 max-w-full animate-pulse bg-sand" />
        </div>
      }
    >
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}

const change = (now: number, before: number) => {
  if (!before) return now ? "New this month" : "No sales yet";
  const pct = Math.round(((now - before) / before) * 100);
  return `${pct >= 0 ? "▲" : "▼"} ${Math.abs(pct)}% on the 30 days before`;
};
const TONE: Partial<Record<OrderStatus, "good" | "warn" | "bad">> = {
  delivered: "good",
  pending_payment: "warn",
  cancelled: "bad",
  failed: "bad",
  refunded: "bad",
};

async function Dashboard({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  const s = await requireAdminPage();
  const sp = await searchParams;
  const role = isStaffRole(s.user.role) ? s.user.role : null;
  const canSee = role && can(role, "dashboard:view");
  const notices = (
    <>
      {sp.denied && (
        <p role="alert" className="flex gap-2 border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" /> Your role doesn’t have access to that page.
        </p>
      )}
      {sp.password === "changed" && (
        <p role="status" className="flex gap-2 border border-success/30 bg-success/5 px-4 py-3 text-sm text-success">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> Password changed.
        </p>
      )}
    </>
  );
  const greeting = (
    <div>
      <p className="eyebrow text-taupe-strong">Dashboard</p>
      <h1 className="display mt-2 text-4xl">
        Good to see you, <em>{s.user.firstName}</em>
      </h1>
    </div>
  );
  if (!canSee)
    return (
      <div className="max-w-4xl space-y-8">
        {greeting}
        {notices}
        <p className="text-sm text-taupe-strong">Use the menu to open your sections.</p>
      </div>
    );

  await connectDb();
  const d = await dashboardStats();
  const showOrders = can(role, "orders:view");
  return (
    <div className="space-y-8">
      {greeting}
      {notices}
      <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Sales today"
          value={formatCents(d.today.revenueCents)}
          note={`${d.today.orders} order${d.today.orders === 1 ? "" : "s"}`}
        />
        <Stat label="Sales · 30 days" value={formatCents(d.revenue)} note={change(d.revenue, d.prevRevenue)} />
        <Stat label="Orders · 30 days" value={d.orders} note={change(d.orders, d.prevOrders)} />
        <Stat label="Average order" value={formatCents(d.aov)} note="Last 30 days" />
      </section>

      {(d.awaiting > 0 || d.pendingReviews > 0 || d.low.length > 0) && (
        <section aria-label="Needs attention" className="flex flex-wrap gap-3">
          {d.awaiting > 0 && showOrders && (
            <Link
              href="/admin/orders?status=pending_payment"
              className="border border-preorder/40 bg-white px-4 py-2.5 text-sm hover:border-ink"
            >
              <strong className="tabular-nums">{d.awaiting}</strong> cash or bank orders to confirm
            </Link>
          )}
          {d.pendingReviews > 0 && can(role, "reviews:moderate") && (
            <Link href="/admin/reviews" className="border border-line bg-white px-4 py-2.5 text-sm hover:border-ink">
              <strong className="tabular-nums">{d.pendingReviews}</strong> reviews to approve
            </Link>
          )}
          {d.low.length > 0 && can(role, "inventory:edit") && (
            <Link
              href="/admin/inventory?level=low"
              className="border border-line bg-white px-4 py-2.5 text-sm hover:border-ink"
            >
              <strong className="tabular-nums">
                {d.low.length}
                {d.low.length === 8 ? "+" : ""}
              </strong>{" "}
              items low on stock
            </Link>
          )}
        </section>
      )}

      <Panel title="Sales · last 30 days" description="Confirmed orders by the day they were placed (Sri Lanka time).">
        <SalesChart days={d.days} />
      </Panel>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Best sellers · 30 days">
          {d.top.length ? (
            <Table head={["Product", "Sold", "Sales"]}>
              {d.top.map((t) => (
                <tr key={t._id}>
                  <td className={td}>
                    {t.title}
                    <p className="text-xs text-taupe-strong">{t.brand}</p>
                  </td>
                  <td className={`${td} tabular-nums`}>{t.qty}</td>
                  <td className={`${td} tabular-nums`}>{formatCents(t.revenue)}</td>
                </tr>
              ))}
            </Table>
          ) : (
            <Empty>No sales in the last 30 days.</Empty>
          )}
        </Panel>
        <Panel title="Orders by status · 30 days">
          {Object.keys(d.byStatus).length ? (
            <ul className="divide-y divide-line">
              {Object.entries(d.byStatus)
                .sort((a, b) => b[1] - a[1])
                .map(([k, n]) => (
                  <li key={k} className="flex items-center justify-between py-2.5 text-sm">
                    {showOrders ? (
                      <Link href={`/admin/orders?status=${k}`} className="hover:underline">
                        {STATUS_LABEL[k as OrderStatus] ?? k}
                      </Link>
                    ) : (
                      (STATUS_LABEL[k as OrderStatus] ?? k)
                    )}
                    <span className="tabular-nums">{n}</span>
                  </li>
                ))}
            </ul>
          ) : (
            <Empty>No orders in the last 30 days.</Empty>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        {showOrders && (
          <Panel title="Latest orders">
            {d.recent.length ? (
              <Table head={["Order", "Customer", "Total", "Status", "Placed"]}>
                {d.recent.map((o) => (
                  <tr key={String(o._id)}>
                    <td className={td}>
                      <Link href={`/admin/orders/${o._id}`} className="font-medium hover:underline">
                        {o.orderNumber}
                      </Link>
                      <p className="text-xs text-taupe-strong">{o.payment && PAYMENT_LABEL[o.payment.method]}</p>
                    </td>
                    <td className={td}>
                      {o.customer?.firstName} {o.customer?.lastName}
                    </td>
                    <td className={`${td} tabular-nums`}>{formatCents(o.pricing?.totalCents ?? 0)}</td>
                    <td className={td}>
                      <Badge tone={TONE[o.status] ?? "neutral"}>{STATUS_LABEL[o.status]}</Badge>
                    </td>
                    <td className={`${td} text-xs whitespace-nowrap`}>{when(o.placedAt)}</td>
                  </tr>
                ))}
              </Table>
            ) : (
              <Empty>No orders yet.</Empty>
            )}
          </Panel>
        )}
        <Panel title="Low stock">
          {d.low.length ? (
            <ul className="divide-y divide-line text-sm">
              {d.low.map((l) => (
                <li key={l.sku} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <Link href={`/admin/products/${l._id}`} className="hover:underline">
                      {l.title}
                    </Link>
                    <span className="block font-mono text-xs text-taupe-strong">{l.sku}</span>
                  </span>
                  <Badge tone={l.available <= 0 ? "bad" : "warn"}>
                    {l.available <= 0 ? "Sold out" : `${l.available} left`}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Everything is well stocked.</Empty>
          )}
        </Panel>
      </div>
    </div>
  );
}
