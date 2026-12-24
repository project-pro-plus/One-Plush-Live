import { Suspense } from "react";
import { notFound } from "next/navigation";
import { trusted, Types } from "mongoose";
import { OrderStatusBadge, PaymentBadge } from "@/components/admin/order-badges";
import {
  AddressForm,
  ConfirmPayment,
  NoteForm,
  RefundForm,
  ResendConfirmation,
  StatusForm,
  WaybillForm,
} from "@/components/admin/order-panels";
import { Badge, PageHeader, PageLoading, Panel, Table, td, when } from "@/components/admin/ui";
import { idParam, openPage } from "@/lib/admin/load";
import { can } from "@/lib/auth/rbac";
import { formatCents } from "@/lib/format";
import { NEXT_STATUS, PAYMENT_LABEL, STATUS_LABEL } from "@/lib/orders/status";
import { Order, Payment } from "@/models/Order";
import { User } from "@/models/User";

export const metadata = { title: "Order" };

const linkBtn =
  "inline-flex h-10 items-center gap-2 border border-ink bg-white px-4 text-xs font-medium tracking-[0.12em] uppercase hover:bg-ink hover:text-cream";

export default function OrderPage(props: PageProps<"/admin/orders/[id]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <OrderPageContent {...props} />
    </Suspense>
  );
}

async function OrderPageContent({ params }: PageProps<"/admin/orders/[id]">) {
  const session = await openPage("orders:view");
  const id = idParam((await params).id);
  if (!id) notFound();
  const o = await Order.findById(id).lean();
  if (!o) notFound();
  const role = session.user.role;
  const staffIds = [
    ...o.statusHistory.map((h) => h.by),
    ...o.notes.map((n) => n.by),
    ...(o.invoice?.printLog ?? []).map((p) => p.by),
  ].filter((x): x is Types.ObjectId => !!x);
  const [payments, people, customer] = await Promise.all([
    Payment.find({ order: o._id }).sort({ receivedAt: -1 }).limit(20).lean(),
    User.find({ _id: trusted({ $in: staffIds }) })
      .select("firstName lastName")
      .lean(),
    o.user ? User.findById(o.user).select("firstName lastName email createdAt").lean() : null,
  ]);
  const nameOf = new Map(people.map((p) => [String(p._id), `${p.firstName} ${p.lastName}`]));
  const who = (by: unknown) => (by ? (nameOf.get(String(by)) ?? "Staff") : "System");

  const a = o.shippingAddress!;
  const pay = o.payment!;
  const p = o.pricing!;
  const canUpdate = can(role, "orders:update");
  const canPrint = can(role, "invoices:print");
  const timeline = [
    ...o.statusHistory.map((h) => ({
      at: h.at,
      title: h.status ? STATUS_LABEL[h.status] : "Update",
      body: h.note ?? null,
      by: who(h.by),
      tag: h.notifiedCustomer ? "Customer emailed" : null,
    })),
    ...o.notes.map((n) => ({
      at: n.at,
      title: n.internal ? "Internal note" : "Note to customer",
      body: n.body,
      by: who(n.by),
      tag: n.internal ? null : "Customer can see",
    })),
    ...(o.invoice?.printLog ?? []).map((l) => ({
      at: l.at,
      title: l.reprint ? "Reprinted" : "Printed",
      body: l.width === "a4" ? "A4" : l.width,
      by: who(l.by),
      tag: null,
    })),
  ].sort((x, y) => +new Date(y.at) - +new Date(x.at));
  const refundable = (p.totalCents - (pay.refundedCents ?? 0)) / 100;
  const tel = a.phone.replace(/^0/, "94");

  return (
    <>
      <PageHeader
        back={{ href: "/admin/orders", label: "Orders" }}
        title={<span className="tabular-nums">{o.orderNumber}</span>}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span>{when(o.placedAt)}</span>
            <OrderStatusBadge status={o.status} />
            <PaymentBadge status={pay.status} />
            {o.invoice?.printed && <Badge>Printed ×{o.invoice.printCount ?? 1}</Badge>}
            {o.source !== "web" && <Badge>{o.source}</Badge>}
          </span>
        }
        actions={
          <>
            {canPrint && (
              <>
                <a className={linkBtn} href={`/admin/print/invoice/${id}`} target="_blank" rel="noopener">
                  {o.invoice?.printed ? "Reprint invoice" : "Print invoice"}
                </a>
                <a className={linkBtn} href={`/admin/print/packing-slips?ids=${id}`} target="_blank" rel="noopener">
                  Packing slip
                </a>
                <a className={linkBtn} href={`/admin/print/labels?ids=${id}`} target="_blank" rel="noopener">
                  Label
                </a>
              </>
            )}
            <a className={linkBtn} href={`/api/admin/orders/${id}/invoice`} download>
              PDF
            </a>
            {canUpdate && <ResendConfirmation id={id} />}
          </>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Table head={["Item", "Qty", "Price", "Total"]}>
            {o.items.map((i) => (
              <tr key={String((i as { _id?: unknown })._id)}>
                <td className={td}>
                  <span className="font-medium">{i.title}</span>
                  <p className="text-xs text-taupe-strong">
                    {[i.brandName, i.variantName, i.sku].filter(Boolean).join(" · ")}
                    {i.availability === "preorder" && " · Pre-order"}
                    {i.isGift && " · Gift"}
                  </p>
                </td>
                <td className={`${td} tabular-nums`}>{i.qty}</td>
                <td className={`${td} whitespace-nowrap tabular-nums`}>{formatCents(i.unitPriceCents)}</td>
                <td className={`${td} whitespace-nowrap tabular-nums`}>{formatCents(i.unitPriceCents * i.qty)}</td>
              </tr>
            ))}
          </Table>
          <Panel>
            <dl className="ml-auto max-w-sm space-y-1.5 text-sm tabular-nums">
              <Line label="Subtotal" value={formatCents(p.subtotalCents)} />
              {o.discounts
                .filter((d) => (d.amountCents ?? 0) > 0)
                .map((d, i) => (
                  <Line
                    key={i}
                    label={d.code ? `Discount (${d.code})` : d.label || "Discount"}
                    value={`− ${formatCents(d.amountCents ?? 0)}`}
                  />
                ))}
              <Line
                label={`Delivery (${o.delivery?.method ?? "standard"})`}
                value={p.deliveryCents ? formatCents(p.deliveryCents) : "Free"}
              />
              {!!p.codFeeCents && <Line label="Cash on delivery fee" value={formatCents(p.codFeeCents)} />}
              {!!p.giftWrapCents && <Line label="Gift wrap" value={formatCents(p.giftWrapCents)} />}
              {!!p.taxCents && <Line label="VAT included" value={formatCents(p.taxCents)} />}
              <div className="flex justify-between border-t border-ink pt-2 font-medium">
                <dt>Total</dt>
                <dd>{formatCents(p.totalCents)}</dd>
              </div>
              {!!pay.refundedCents && <Line label="Refunded" value={`− ${formatCents(pay.refundedCents)}`} />}
            </dl>
            {(o.giftWrap || o.customerNote) && (
              <div className="mt-4 space-y-1 border-t border-line pt-4 text-sm">
                {o.giftWrap && (
                  <p>
                    <strong className="font-medium">Gift wrap</strong>
                    {o.giftMessage ? ` — “${o.giftMessage}”` : ""}
                  </p>
                )}
                {o.customerNote && (
                  <p>
                    <strong className="font-medium">Customer note:</strong> {o.customerNote}
                  </p>
                )}
              </div>
            )}
          </Panel>
          <Panel title="Timeline">
            {canUpdate && (
              <div className="mb-6">
                <NoteForm id={id} />
              </div>
            )}
            <ol className="space-y-4">
              {timeline.map((t, i) => (
                <li key={i} className="border-l-2 border-line pl-4 text-sm">
                  <p className="font-medium">
                    {t.title} {t.tag && <span className="ml-1 text-xs font-normal text-taupe-strong">· {t.tag}</span>}
                  </p>
                  {t.body && <p className="mt-0.5 whitespace-pre-line">{t.body}</p>}
                  <p className="mt-0.5 text-xs text-taupe-strong">
                    {when(t.at)} · {t.by}
                  </p>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="space-y-6">
          {canUpdate && (
            <Panel title="Status">
              <StatusForm id={id} next={NEXT_STATUS[o.status]} waybill={o.courier?.waybill ?? null} />
            </Panel>
          )}
          <Panel title="Customer">
            <p className="font-medium">
              {o.customer!.firstName} {o.customer!.lastName}
            </p>
            <p className="text-sm">
              <a className="underline-offset-4 hover:underline" href={`mailto:${o.customer!.email}`}>
                {o.customer!.email}
              </a>
            </p>
            <p className="text-sm">
              <a className="underline-offset-4 hover:underline" href={`tel:+${tel}`}>
                {o.customer!.phone}
              </a>
              {" · "}
              <a
                className="underline-offset-4 hover:underline"
                href={`https://wa.me/${tel}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                WhatsApp
              </a>
            </p>
            <p className="mt-2 text-xs text-taupe-strong">
              {customer ? `Account since ${when(customer.createdAt)}` : "Guest checkout"}
            </p>
          </Panel>
          <Panel title="Deliver to">
            <address className="text-sm not-italic">
              {a.firstName} {a.lastName}
              <br />
              {a.line1}
              {a.line2 && (
                <>
                  <br />
                  {a.line2}
                </>
              )}
              <br />
              {a.city} {a.postalCode}
              <br />
              {a.district} District, {a.province} Province
              {a.landmark && (
                <>
                  <br />
                  Near {a.landmark}
                </>
              )}
              <br />
              {a.phone}
            </address>
            <p className="mt-2 text-xs text-taupe-strong">
              {o.delivery?.method === "express" ? "Express" : "Standard"} · {o.delivery?.estimatedDays}
            </p>
            {canUpdate && ["pending_payment", "paid", "processing", "packed"].includes(o.status) && (
              <div className="mt-4">
                <AddressForm
                  id={id}
                  value={{
                    firstName: a.firstName,
                    lastName: a.lastName,
                    phone: a.phone,
                    line1: a.line1,
                    line2: a.line2 ?? "",
                    city: a.city,
                    district: a.district,
                    postalCode: a.postalCode ?? "",
                    landmark: a.landmark ?? "",
                  }}
                />
              </div>
            )}
          </Panel>
          <Panel title="Courier" description={o.courier?.provider ?? "Pronto Lanka"}>
            {canUpdate ? (
              <WaybillForm id={id} waybill={o.courier?.waybill ?? null} trackingUrl={o.courier?.trackingUrl ?? null} />
            ) : (
              <p className="text-sm">{o.courier?.waybill ?? "No waybill yet"}</p>
            )}
            {o.courier?.handedAt && (
              <p className="mt-2 text-xs text-taupe-strong">Handed over {when(o.courier.handedAt)}</p>
            )}
            {o.courier?.deliveredAt && (
              <p className="text-xs text-taupe-strong">Delivered {when(o.courier.deliveredAt)}</p>
            )}
          </Panel>
          <Panel title="Payment">
            <dl className="space-y-1.5 text-sm">
              <Line label="Method" value={PAYMENT_LABEL[pay.method]} />
              <div className="flex justify-between gap-3">
                <dt className="text-taupe-strong">Status</dt>
                <dd>
                  <PaymentBadge status={pay.status} />
                </dd>
              </div>
              {pay.payhereId && <Line label="PayHere payment ID" value={pay.payhereId} />}
              {pay.paidAt && <Line label="Paid" value={when(pay.paidAt)} />}
              {pay.codCollectedAt && <Line label="Cash collected" value={when(pay.codCollectedAt)} />}
            </dl>
            {canUpdate &&
              pay.method !== "payhere" &&
              pay.status !== "paid" &&
              !["refunded", "partially_refunded"].includes(pay.status) &&
              (pay.method === "cod"
                ? ["processing", "packed", "handed_to_courier", "out_for_delivery", "delivered"].includes(o.status)
                : ["pending_payment", "cancelled"].includes(o.status)) && (
                <div className="mt-4">
                  <ConfirmPayment id={id} method={pay.method} amount={formatCents(p.totalCents)} />
                </div>
              )}
            {payments.length > 0 && (
              <div className="mt-4 border-t border-line pt-3">
                <p className="mb-2 text-xs font-medium tracking-[0.12em] uppercase">PayHere messages</p>
                <ul className="space-y-2 text-xs">
                  {payments.map((x) => (
                    <li key={String(x._id)} className="flex justify-between gap-2">
                      <span>
                        {when(x.receivedAt)} · {x.status ?? x.statusCode}
                        {x.method ? ` · ${x.method}` : ""}
                        {x.cardMask ? ` ${x.cardMask}` : ""}
                      </span>
                      <span className={x.md5Verified && x.amountMatched !== false ? "text-success" : "text-danger"}>
                        {x.md5Verified ? (x.amountMatched === false ? "Amount ✗" : "Signed ✓") : "Signature ✗"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {can(role, "orders:refund") &&
              ["paid", "partially_refunded", "chargeback"].includes(pay.status) &&
              refundable > 0 && (
                <div className="mt-4">
                  <RefundForm id={id} maxRupees={refundable} />
                </div>
              )}
          </Panel>
        </div>
      </div>
    </>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-taupe-strong">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}
