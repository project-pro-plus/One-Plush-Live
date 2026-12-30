import { Suspense } from "react";
import Link from "next/link";
import { PromotionMove } from "@/components/admin/promotion-move";
import { Badge, ButtonLink, Empty, PageHeader, PageLoading, Table, td, when } from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { Promotion, PROMOTION_ORDER } from "@/models/Commerce";

export const metadata = { title: "Offers" };

/** "20% off", "Rs. 500 off each" · "over Rs. 10,000"; older offers of other types do nothing now. */
function discountText(p: {
  kind: string;
  discount?: { type?: string | null; value?: number | null } | null;
  minOrderCents?: number | null;
}) {
  const d = p.discount;
  if ((p.kind !== "sale" && p.kind !== "flash_sale") || !d?.type) return "Not used (older offer type)";
  const rs = (c: number) => `Rs. ${(c / 100).toLocaleString("en-LK")}`;
  const off = d.type === "percent" ? `${d.value}% off` : `${rs(d.value ?? 0)} off each`;
  return p.minOrderCents ? `${off} · over ${rs(p.minOrderCents)}` : off;
}

export default function PromotionsPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await openPage("promotions:edit");
  const list = await Promotion.find().sort(PROMOTION_ORDER).limit(300).lean();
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
        description="Automatic discounts — no code needed. Higher in the list = higher priority: each item gets only the highest offer that covers it."
        actions={<ButtonLink href="/admin/promotions/new">Add offer</ButtonLink>}
      />
      {list.length ? (
        <Table head={["Priority", "Offer", "Discount", "When", "Status"]}>
          {list.map((p, i) => {
            const [tone, label] = state(p);
            return (
              <tr key={String(p._id)}>
                <td className={td}>
                  <PromotionMove id={String(p._id)} first={i === 0} last={i === list.length - 1} />
                </td>
                <td className={td}>
                  <Link href={`/admin/promotions/${p._id}`} className="font-medium hover:underline">
                    {p.name}
                  </Link>
                  {p.combinable && <p className="text-xs text-taupe-strong">Works with discount codes</p>}
                </td>
                <td className={td}>{discountText(p)}</td>
                <td className={`${td} text-xs`}>
                  {when(p.startsAt)}
                  <br />
                  {p.endsAt ? `to ${when(p.endsAt)}` : "no end date"}
                </td>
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
