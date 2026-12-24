import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CustomerActions, CustomerNotes } from "@/components/admin/customer-panels";
import { OrderStatusBadge } from "@/components/admin/order-badges";
import { Badge, Empty, PageHeader, PageLoading, Panel, Stat, Table, td, when } from "@/components/admin/ui";
import { can, type StaffRole } from "@/lib/auth/rbac";
import { idParam, openPage } from "@/lib/admin/load";
import { formatCents } from "@/lib/format";
import { CONFIRMED } from "@/lib/orders/status";
import { Review } from "@/models/Commerce";
import { Order } from "@/models/Order";
import { User } from "@/models/User";

export const metadata = { title: "Customer" };

export default function CustomerPage(props: PageProps<"/admin/customers/[id]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: PageProps<"/admin/customers/[id]">) {
  const session = await openPage("customers:view");
  const id = idParam((await params).id);
  if (!id) notFound();
  const u = await User.findOne({ _id: id, role: "customer" }).lean();
  if (!u || u.status === "deleted") notFound();
  const [orders, reviews] = await Promise.all([
    Order.find({ $or: [{ user: u._id }, { user: null, "customer.email": u.email }] })
      .sort({ placedAt: -1 })
      .limit(100)
      .select("orderNumber placedAt status pricing.totalCents payment.method")
      .lean(),
    Review.countDocuments({ user: u._id }),
  ]);
  const confirmed = orders.filter((o) => CONFIRMED.includes(o.status));
  const spent = confirmed.reduce((s, o) => s + (o.pricing?.totalCents ?? 0), 0);
  const edit = can(session.user.role as StaffRole, "customers:edit");
  return (
    <>
      <PageHeader
        back={{ href: "/admin/customers", label: "Customers" }}
        title={`${u.firstName} ${u.lastName}`}
        description={u.email}
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        <Stat label="Orders" value={String(confirmed.length)} />
        <Stat label="Spent" value={formatCents(spent)} />
        <Stat label="Average order" value={formatCents(confirmed.length ? Math.round(spent / confirmed.length) : 0)} />
        <Stat label="Reviews" value={String(reviews)} />
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Panel title="Orders">
            {orders.length ? (
              <Table head={["Order", "Placed", "Total", "Status"]}>
                {orders.map((o) => (
                  <tr key={String(o._id)}>
                    <td className={td}>
                      <Link href={`/admin/orders/${o._id}`} className="font-medium hover:underline">
                        {o.orderNumber}
                      </Link>
                    </td>
                    <td className={`${td} text-xs`}>{when(o.placedAt)}</td>
                    <td className={`${td} tabular-nums`}>{formatCents(o.pricing?.totalCents ?? 0)}</td>
                    <td className={td}>
                      <OrderStatusBadge status={o.status} />
                    </td>
                  </tr>
                ))}
              </Table>
            ) : (
              <Empty>No orders yet.</Empty>
            )}
          </Panel>
          <Panel title="Addresses">
            {u.addresses?.length ? (
              <ul className="grid gap-4 text-sm sm:grid-cols-2">
                {u.addresses.map((a, i) => (
                  <li key={i} className="border border-line p-3">
                    <p className="font-medium">
                      {a.firstName} {a.lastName} {a.isDefault && <Badge>Default</Badge>}
                    </p>
                    <p>{[a.line1, a.line2, a.city, a.district, a.postalCode].filter(Boolean).join(", ")}</p>
                    <p className="text-taupe-strong">{a.phone}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No saved addresses.</Empty>
            )}
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="Account">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-taupe-strong">Phone</dt>
                <dd>{u.phone ? <a href={`tel:${u.phone}`}>{u.phone}</a> : "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-taupe-strong">Joined</dt>
                <dd>{when(u.createdAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-taupe-strong">Last sign-in</dt>
                <dd>{when(u.lastLoginAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-taupe-strong">Email confirmed</dt>
                <dd>{u.emailVerified ? "Yes" : "No"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-taupe-strong">Newsletter</dt>
                <dd>{u.marketingOptIn ? "Subscribed" : "No"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-taupe-strong">Status</dt>
                <dd>{u.status === "blocked" ? <Badge tone="bad">Blocked</Badge> : "Active"}</dd>
              </div>
              {u.deletionRequestedAt && (
                <div className="flex justify-between gap-3">
                  <dt className="text-taupe-strong">Asked to delete</dt>
                  <dd>
                    <Badge tone="warn">{when(u.deletionRequestedAt)}</Badge>
                  </dd>
                </div>
              )}
            </dl>
          </Panel>
          {edit && (
            <>
              <Panel title="Notes">
                <CustomerNotes id={id} initial={u.staffNotes ?? ""} />
              </Panel>
              <Panel title="Actions">
                <CustomerActions
                  id={id}
                  email={u.email}
                  blocked={u.status === "blocked"}
                  deletionRequested={!!u.deletionRequestedAt}
                />
              </Panel>
            </>
          )}
        </div>
      </div>
    </>
  );
}
