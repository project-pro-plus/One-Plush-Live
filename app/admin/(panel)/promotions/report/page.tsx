import { Suspense } from "react";
import { Empty, FilterBar, FilterField, PageHeader, PageLoading, Table, control, one, td } from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { lkMidnight } from "@/lib/admin/stats";
import { formatCents } from "@/lib/format";
import { CONFIRMED } from "@/lib/orders/status";
import { Order } from "@/models/Order";

export const metadata = { title: "Offer performance" };

export default function ReportPage(props: PageProps<"/admin/promotions/report">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content {...props} />
    </Suspense>
  );
}

/** Uses, revenue and discount given per offer and per code, from confirmed orders. */
async function Content({ searchParams }: PageProps<"/admin/promotions/report">) {
  await openPage("reports:view");
  const days = Math.max(1, Math.min(365, Number(one((await searchParams).days)) || 30));
  const rows = await Order.aggregate<{
    _id: { kind: string; name: string };
    orders: number;
    revenue: number;
    discount: number;
  }>([
    { $match: { status: { $in: CONFIRMED }, placedAt: { $gte: lkMidnight(days - 1) } } },
    { $unwind: "$discounts" },
    {
      $group: {
        _id: { kind: "$discounts.kind", name: { $ifNull: ["$discounts.code", "$discounts.label"] } },
        orders: { $sum: 1 },
        revenue: { $sum: "$pricing.totalCents" },
        discount: { $sum: "$discounts.amountCents" },
      },
    },
    { $sort: { revenue: -1 } },
  ]);
  return (
    <>
      <PageHeader
        title="Offer performance"
        description={`Confirmed orders in the last ${days} days. Revenue is the full value of the orders that used each offer or code.`}
      />
      <FilterBar>
        <FilterField label="Period">
          <select name="days" defaultValue={String(days)} className={control}>
            {[7, 30, 90, 365].map((d) => (
              <option key={d} value={d}>
                Last {d} days
              </option>
            ))}
          </select>
        </FilterField>
      </FilterBar>
      {rows.length ? (
        <Table head={["Offer or code", "Orders", "Revenue", "Discount given"]}>
          {rows.map((r) => (
            <tr key={`${r._id.kind}-${r._id.name}`}>
              <td className={td}>
                {r._id.name}
                <p className="text-xs text-taupe-strong">
                  {r._id.kind === "coupon" ? "Discount code" : "Automatic offer"}
                </p>
              </td>
              <td className={`${td} tabular-nums`}>{r.orders}</td>
              <td className={`${td} tabular-nums`}>{formatCents(r.revenue)}</td>
              <td className={`${td} tabular-nums`}>{formatCents(r.discount)}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>No orders used an offer or code in this period.</Empty>
      )}
    </>
  );
}
