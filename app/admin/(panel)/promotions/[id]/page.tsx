import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PromotionForm } from "@/components/admin/promo-forms";
import { PageHeader, PageLoading } from "@/components/admin/ui";
import { idParam, img, openPage } from "@/lib/admin/load";
import { promotionValue, scopeOptions } from "@/lib/admin/promos";
import { Promotion } from "@/models/Commerce";

export const metadata = { title: "Offer" };

export default function PromotionPage(props: PageProps<"/admin/promotions/[id]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: PageProps<"/admin/promotions/[id]">) {
  await openPage("promotions:edit");
  const id = idParam((await params).id);
  const [p, options] = await Promise.all([id ? Promotion.findById(id).lean() : null, scopeOptions()]);
  if (id && !p) notFound();
  return (
    <>
      <PageHeader back={{ href: "/admin/promotions", label: "Offers" }} title={p?.name ?? "New offer"} />
      <PromotionForm id={id} initial={promotionValue(p, img)} options={options} />
    </>
  );
}
