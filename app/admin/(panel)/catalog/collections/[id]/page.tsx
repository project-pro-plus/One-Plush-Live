import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import { notFound } from "next/navigation";
import { CollectionForm } from "@/components/admin/catalog-forms";
import { PageHeader } from "@/components/admin/ui";
import { idParam, img, openPage, seoValue } from "@/lib/admin/load";
import { Product, ProductCollection } from "@/models";
import { trusted } from "mongoose";

export const metadata = { title: "Collection" };

export default function CollectionPage(props: PageProps<"/admin/catalog/collections/[id]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <CollectionPageContent {...props} />
    </Suspense>
  );
}

async function CollectionPageContent({ params }: PageProps<"/admin/catalog/collections/[id]">) {
  await openPage("catalog:edit");
  const id = idParam((await params).id);
  const c = id ? await ProductCollection.findById(id).lean() : null;
  if (id && !c) notFound();
  const products = c
    ? await Product.find({ _id: trusted({ $in: c.products }) })
        .select("slug")
        .lean()
    : [];
  const slugOf = new Map(products.map((p) => [String(p._id), p.slug]));
  return (
    <>
      <PageHeader
        title={c?.name ?? "New collection"}
        back={{ href: "/admin/catalog/collections", label: "Collections" }}
      />
      <CollectionForm
        id={id}
        initial={{
          name: c?.name ?? "",
          slug: c?.slug ?? "",
          description: c?.description ?? "",
          products: (c?.products ?? []).map((p) => slugOf.get(String(p))).filter((s): s is string => !!s),
          banner: img(c?.banner),
          active: c?.active ?? true,
          seo: seoValue(c?.seo),
        }}
      />
    </>
  );
}
