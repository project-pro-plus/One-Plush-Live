import { Suspense } from "react";
import { trusted } from "mongoose";
import { cn } from "cn";
import { OrderTable, type OrderRow } from "@/components/admin/order-table";
import {
  ButtonLink,
  Empty,
  FilterBar,
  FilterField,
  PageHeader,
  PageLoading,
  Pager,
  control,
  pageOf,
} from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { orderFilterOf, orderMatch } from "@/lib/admin/orders";
import { UNPRINTED_STATUSES } from "@/lib/admin/print";
import { can } from "@/lib/auth/rbac";
import { DISTRICT_NAMES } from "@/lib/config/geo";
import { PAYMENT_LABEL, PAYMENT_STATUS_LABEL, STATUS_LABEL } from "@/lib/orders/status";
import { Order, ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from "@/models/Order";

export const metadata = { title: "Orders" };
const SIZE = 50;

export default function OrdersPage(props: PageProps<"/admin/orders">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <OrdersPageContent {...props} />
    </Suspense>
  );
}

async function OrdersPageContent({ searchParams }: PageProps<"/admin/orders">) {
  const session = await openPage("orders:view");
  const sp = await searchParams;
  const f = orderFilterOf(sp);
  const page = pageOf(sp.page);
  const match = orderMatch(f);
  const [docs, total, unprinted] = await Promise.all([
    Order.find(match)
      .sort({ placedAt: -1 })
      .skip((page - 1) * SIZE)
      .limit(SIZE)
      .select(
        "orderNumber placedAt customer shippingAddress.district items.qty pricing.totalCents status payment.method payment.status invoice.printed source courier.waybill",
      )
      .lean(),
    Order.countDocuments(match),
    Order.countDocuments({
      "invoice.printed": trusted({ $ne: true }),
      status: trusted({ $in: [...UNPRINTED_STATUSES] }),
    }),
  ]);
  const rows: OrderRow[] = docs.map((o) => ({
    id: String(o._id),
    orderNumber: o.orderNumber,
    placedAt: o.placedAt.toISOString(),
    customer: `${o.customer!.firstName} ${o.customer!.lastName}`,
    phone: o.customer!.phone,
    district: o.shippingAddress?.district ?? "",
    items: o.items.reduce((n, i) => n + i.qty, 0),
    totalCents: o.pricing!.totalCents,
    status: o.status,
    method: PAYMENT_LABEL[o.payment!.method].replace(/ \(PayHere\)$/, ""),
    payStatus: o.payment!.status,
    printed: !!o.invoice?.printed,
    source: o.source,
    waybill: o.courier?.waybill || null,
  }));
  const canPrint = can(session.user.role, "invoices:print");
  const exportQuery = new URLSearchParams(Object.entries(f).filter(([, v]) => v));
  exportQuery.set("format", "orders");
  return (
    <>
      <PageHeader
        title="Orders"
        description={`${total} order${total === 1 ? "" : "s"}`}
        actions={
          <>
            {canPrint && unprinted > 0 && (
              <a
                href={`/admin/print/invoices?unprinted=1${f.status && (UNPRINTED_STATUSES as readonly string[]).includes(f.status) ? `&status=${f.status}` : ""}`}
                target="_blank"
                rel="noopener"
                className="inline-flex h-10 items-center gap-2 bg-ink px-4 text-xs font-medium tracking-[0.12em] text-cream uppercase hover:bg-ink/85"
              >
                Print {unprinted} unprinted
              </a>
            )}
            <ButtonLink variant="outline" href={`/api/admin/orders/export?${exportQuery}`} download>
              Export CSV
            </ButtonLink>
            <ButtonLink variant="outline" href="/api/admin/orders/export?format=pronto" download>
              Pronto sheet (packed)
            </ButtonLink>
            {can(session.user.role, "orders:update") && <ButtonLink href="/admin/orders/new">New order</ButtonLink>}
          </>
        }
      />
      <FilterBar>
        <FilterField label="Search">
          <input
            name="q"
            defaultValue={f.q}
            placeholder="Order no., name, phone, email, waybill"
            className={cn(control, "min-w-64")}
          />
        </FilterField>
        <FilterField label="Status">
          <select name="status" defaultValue={f.status} className={control}>
            <option value="">Any</option>
            <option value="open">To send (paid → packed)</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField label="Payment">
          <select name="payStatus" defaultValue={f.payStatus} className={control}>
            <option value="">Any</option>
            {PAYMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PAYMENT_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField label="Method">
          <select name="pay" defaultValue={f.pay} className={control}>
            <option value="">Any</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {PAYMENT_LABEL[m]}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField label="District">
          <select name="district" defaultValue={f.district} className={control}>
            <option value="">Any</option>
            {[...DISTRICT_NAMES].sort().map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField label="From">
          <input type="date" name="from" defaultValue={f.from} className={control} />
        </FilterField>
        <FilterField label="To">
          <input type="date" name="to" defaultValue={f.to} className={control} />
        </FilterField>
        <FilterField label="Invoice">
          <select name="printed" defaultValue={f.printed} className={control}>
            <option value="">Any</option>
            <option value="no">Not printed</option>
            <option value="yes">Printed</option>
          </select>
        </FilterField>
        <FilterField label="Source">
          <select name="source" defaultValue={f.source} className={control}>
            <option value="">Any</option>
            <option value="web">Website</option>
            <option value="phone">Phone</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="manual">In person</option>
          </select>
        </FilterField>
      </FilterBar>
      {rows.length ? <OrderTable rows={rows} canPrint={canPrint} /> : <Empty>No orders match.</Empty>}
      <Pager page={page} pages={Math.ceil(total / SIZE)} params={sp} path="/admin/orders" />
    </>
  );
}
