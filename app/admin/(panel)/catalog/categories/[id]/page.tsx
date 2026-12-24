import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import { notFound } from "next/navigation";
import { CategoryForm } from "@/components/admin/catalog-forms";
import { PageHeader } from "@/components/admin/ui";
import { categoryOptions } from "@/lib/admin/catalog";
import { idParam, img, openPage, seoValue } from "@/lib/admin/load";
import { Category } from "@/models";

export const metadata = { title: "Category" };

export default function CategoryPage(props: PageProps<"/admin/catalog/categories/[id]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <CategoryPageContent {...props} />
    </Suspense>
  );
}

async function CategoryPageContent({ params }: PageProps<"/admin/catalog/categories/[id]">) {
  await openPage("catalog:edit");
  const id = idParam((await params).id);
  const c = id ? await Category.findById(id).lean() : null;
  if (id && !c) notFound();
  const parents = (await categoryOptions()).filter((o) => o.level < 3 && !(c && o.path.startsWith(`${c.path}/`)));
  return (
    <>
      <PageHeader title={c?.name ?? "New category"} back={{ href: "/admin/catalog/categories", label: "Categories" }} />
      <CategoryForm
        id={id}
        parents={parents}
        initial={{
          name: c?.name ?? "",
          slug: c?.slug ?? "",
          parent: c?.parent ? String(c.parent) : null,
          position: c?.position ?? 0,
          description: c?.description ?? "",
          image: img(c?.image),
          banner: img(c?.banner),
          active: c?.active ?? true,
          showInMenu: c?.showInMenu ?? true,
          seo: seoValue(c?.seo),
        }}
      />
    </>
  );
}
