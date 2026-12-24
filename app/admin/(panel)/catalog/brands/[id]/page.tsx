import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import { notFound } from "next/navigation";
import { BrandForm } from "@/components/admin/catalog-forms";
import { PageHeader } from "@/components/admin/ui";
import { idParam, img, openPage, seoValue } from "@/lib/admin/load";
import { Brand } from "@/models";

export const metadata = { title: "Brand" };

export default function BrandPage(props: PageProps<"/admin/catalog/brands/[id]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <BrandPageContent {...props} />
    </Suspense>
  );
}

async function BrandPageContent({ params }: PageProps<"/admin/catalog/brands/[id]">) {
  await openPage("catalog:edit");
  const id = idParam((await params).id);
  const b = id ? await Brand.findById(id).lean() : null;
  if (id && !b) notFound();
  return (
    <>
      <PageHeader title={b?.name ?? "New brand"} back={{ href: "/admin/catalog/brands", label: "Brands" }} />
      <BrandForm
        id={id}
        initial={{
          name: b?.name ?? "",
          slug: b?.slug ?? "",
          origin: b?.origin ?? "",
          country: b?.country ?? "",
          description: b?.description ?? "",
          logo: img(b?.logo),
          banner: img(b?.banner),
          featured: !!b?.featured,
          position: b?.position ?? 0,
          active: b?.active ?? true,
          seo: seoValue(b?.seo),
        }}
      />
    </>
  );
}
