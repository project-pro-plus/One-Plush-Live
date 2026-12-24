import { Suspense } from "react";
import Link from "next/link";
import { Badge, ButtonLink, Empty, PageHeader, PageLoading, Table, td, when } from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { PROMO_KINDS } from "@/lib/admin/promo-schemas";
import { Promotion } from "@/models/Commerce";

export const metadata = { title: "Offers" };

export default function PromotionsPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await openPage("promotions:edit");
  const list = await Promotion.find().sort({ active: -1, startsAt: -1 }).limit(300).lean();
  const now = +new Date();
  const state = (p: (typeof list)[number]) =>
    !p.active
      ? (["neutral", "Off"] as const)
      : +p.startsAt > now
        ? (["warn", "Scheduled"] as const)
        : p.endsAt && +p.endsAt <= now
          ? (["neutral", "Ended"] as const)
          : (["good", "Running"] as const);
  return (
    <>
      <PageHeader
        title="Offers"
        description="Automatic discounts — no code needed. Sales also show on product pages as the reduced price."
        actions={<ButtonLink href="/admin/promotions/new">Add offer</ButtonLink>}
      />
      {list.length ? (
        <Table head={["Offer", "Type", "When", "Priority", "Status"]}>
          {list.map((p) => {
            const [tone, label] = state(p);
            return (
              <tr key={String(p._id)}>
                <td className={td}>
                  <Link href={`/admin/promotions/${p._id}`} className="font-medium hover:underline">
                    {p.name}
                  </Link>
                  {p.combinable && <p className="text-xs text-taupe-strong">Combines with others</p>}
                </td>
                <td className={td}>{PROMO_KINDS[p.kind]}</td>
                <td className={`${td} text-xs`}>
                  {when(p.startsAt)}
                  <br />
                  {p.endsAt ? `to ${when(p.endsAt)}` : "no end date"}
                </td>
                <td className={`${td} tabular-nums`}>{p.priority}</td>
                <td className={td}>
                  <Badge tone={tone}>{label}</Badge>
                </td>
              </tr>
            );
          })}
        </Table>
      ) : (
        <Empty>No offers yet.</Empty>
      )}
    </>
  );
}
