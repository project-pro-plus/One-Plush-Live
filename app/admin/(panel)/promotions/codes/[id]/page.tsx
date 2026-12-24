import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CouponForm } from "@/components/admin/promo-forms";
import { PageHeader, PageLoading } from "@/components/admin/ui";
import { idParam, openPage } from "@/lib/admin/load";
import { couponValue, scopeOptions } from "@/lib/admin/promos";
import { Coupon } from "@/models/Commerce";

export const metadata = { title: "Discount code" };

export default function CodePage(props: PageProps<"/admin/promotions/codes/[id]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: PageProps<"/admin/promotions/codes/[id]">) {
  await openPage("promotions:edit");
  const id = idParam((await params).id);
  const [c, options] = await Promise.all([id ? Coupon.findById(id).lean() : null, scopeOptions()]);
  if (id && !c) notFound();
  return (
    <>
      <PageHeader back={{ href: "/admin/promotions/codes", label: "Discount codes" }} title={c?.code ?? "New code"} />
      <CouponForm id={id} initial={couponValue(c)} options={options} used={c?.usedCount ?? 0} />
    </>
  );
}
