import { Suspense } from "react";
import Link from "next/link";
import { Badge, ButtonLink, Empty, PageHeader, PageLoading, Table, td, when } from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { formatCents } from "@/lib/format";
import { Coupon } from "@/models/Commerce";

export const metadata = { title: "Discount codes" };

export default function CodesPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await openPage("promotions:edit");
  const list = await Coupon.find().sort({ active: -1, createdAt: -1 }).limit(500).lean();
  return (
    <>
      <PageHeader
        title="Discount codes"
        description="Codes shoppers type in the bag."
        actions={<ButtonLink href="/admin/promotions/codes/new">Add code</ButtonLink>}
      />
      {list.length ? (
        <Table head={["Code", "Gives", "Used", "Ends", "Status"]}>
          {list.map((c) => (
            <tr key={String(c._id)}>
              <td className={td}>
                <Link href={`/admin/promotions/codes/${c._id}`} className="font-medium tracking-wide hover:underline">
                  {c.code}
                </Link>
                {c.description && <p className="text-xs text-taupe-strong">{c.description}</p>}
              </td>
              <td className={td}>
                {c.type === "percent"
                  ? `${c.value}% off`
                  : c.type === "fixed"
                    ? `${formatCents(c.value ?? 0)} off`
                    : "Free delivery"}
                {!!c.minOrderCents && <p className="text-xs text-taupe-strong">over {formatCents(c.minOrderCents)}</p>}
              </td>
              <td className={`${td} tabular-nums`}>
                {c.usedCount}
                {c.usageLimit ? ` / ${c.usageLimit}` : ""}
              </td>
              <td className={`${td} text-xs`}>{c.endsAt ? when(c.endsAt) : "—"}</td>
              <td className={td}>{c.active ? <Badge tone="good">On</Badge> : <Badge>Off</Badge>}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>No codes yet.</Empty>
      )}
    </>
  );
}
