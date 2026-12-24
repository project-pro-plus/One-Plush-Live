import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import { notFound } from "next/navigation";
import { AttributeForm } from "@/components/admin/catalog-forms";
import { PageHeader } from "@/components/admin/ui";
import { idParam, openPage } from "@/lib/admin/load";
import { Attribute } from "@/models";

export const metadata = { title: "Attribute" };

export default function AttributePage(props: PageProps<"/admin/catalog/attributes/[id]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <AttributePageContent {...props} />
    </Suspense>
  );
}

async function AttributePageContent({ params }: PageProps<"/admin/catalog/attributes/[id]">) {
  await openPage("catalog:edit");
  const id = idParam((await params).id);
  const a = id ? await Attribute.findById(id).lean() : null;
  if (id && !a) notFound();
  return (
    <>
      <PageHeader
        title={a?.name ?? "New attribute"}
        back={{ href: "/admin/catalog/attributes", label: "Attributes" }}
      />
      <AttributeForm
        id={id}
        initial={{
          key: a?.key ?? "",
          name: a?.name ?? "",
          values: (a?.values ?? []).map((v) => ({ value: v.value, label: v.label })),
          filterable: a?.filterable ?? true,
          position: a?.position ?? 0,
        }}
      />
    </>
  );
}
