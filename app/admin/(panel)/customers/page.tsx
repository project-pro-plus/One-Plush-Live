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
  Table,
  control,
  one,
  pageOf,
  td,
  when,
} from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { formatCents } from "@/lib/format";
import { CONFIRMED } from "@/lib/orders/status";
import { Order } from "@/models/Order";
import { User } from "@/models/User";

export const metadata = { title: "Customers" };

export default function CustomersPage(props: PageProps<"/admin/customers">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content {...props} />
    </Suspense>
  );
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function Content({ searchParams }: PageProps<"/admin/customers">) {
  await openPage("customers:view");
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 80);
  const show = one(sp.show);
  const page = pageOf(sp.page);
  const per = 50;
  const filter: Record<string, unknown> = { role: "customer", status: trusted({ $ne: "deleted" }) };
  if (q) {
    const re = new RegExp(escape(q), "i");
    const digits = q.replace(/\D/g, "");
    Object.assign(filter, {
      $or: [
        { email: trusted(re) },
        { firstName: trusted(re) },
        { lastName: trusted(re) },
        ...(digits.length >= 6 ? [{ phone: trusted(new RegExp(escape(digits))) }] : []),
      ],
    });
  }
  if (show === "blocked") filter.status = "blocked";
  if (show === "deletion") filter.deletionRequestedAt = trusted({ $ne: null });
  if (show === "subscribed") filter.marketingOptIn = true;
  const [list, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * per)
      .limit(per)
      .select("firstName lastName email phone status createdAt lastLoginAt deletionRequestedAt marketingOptIn")
      .lean(),
    User.countDocuments(filter),
  ]);
  const spend = await Order.aggregate<{ _id: unknown; orders: number; total: number }>([
    { $match: { user: { $in: list.map((u) => u._id) }, status: { $in: CONFIRMED } } },
    { $group: { _id: "$user", orders: { $sum: 1 }, total: { $sum: "$pricing.totalCents" } } },
  ]);
  const byUser = new Map(spend.map((s) => [String(s._id), s]));
  return (
    <>
      <PageHeader
        title="Customers"
        description={`${total} account${total === 1 ? "" : "s"}. Guests who checked out without an account are under Orders.`}
      />
      <FilterBar>
        <FilterField label="Search">
          <input name="q" defaultValue={q} placeholder="Name, email or phone" className={control} />
        </FilterField>
        <FilterField label="Show">
          <select name="show" defaultValue={show} className={control}>
            <option value="">Everyone</option>
            <option value="subscribed">Newsletter subscribers</option>
            <option value="blocked">Blocked</option>
            <option value="deletion">Asked to be deleted</option>
          </select>
        </FilterField>
      </FilterBar>
      {list.length ? (
        <Table head={["Customer", "Phone", "Orders", "Spent", "Joined", "Last sign-in", ""]}>
          {list.map((u) => {
            const s = byUser.get(String(u._id));
            return (
              <tr key={String(u._id)}>
                <td className={td}>
                  <Link href={`/admin/customers/${u._id}`} className="font-medium hover:underline">
                    {u.firstName} {u.lastName}
                  </Link>
                  <p className="text-xs text-taupe-strong">{u.email}</p>
                </td>
                <td className={td}>{u.phone ?? "—"}</td>
                <td className={`${td} tabular-nums`}>{s?.orders ?? 0}</td>
                <td className={`${td} tabular-nums`}>{formatCents(s?.total ?? 0)}</td>
                <td className={`${td} text-xs`}>{when(u.createdAt)}</td>
                <td className={`${td} text-xs`}>{when(u.lastLoginAt)}</td>
                <td className={td}>
                  {u.status === "blocked" && <Badge tone="bad">Blocked</Badge>}
                  {u.deletionRequestedAt && <Badge tone="warn">Delete request</Badge>}
                </td>
              </tr>
            );
          })}
        </Table>
      ) : (
        <Empty>No customers match.</Empty>
      )}
      <Pager page={page} pages={Math.ceil(total / per)} params={sp} path="/admin/customers" />
    </>
  );
}
