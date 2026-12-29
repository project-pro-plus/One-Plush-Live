import { Suspense } from "react";
import { AttributeEdit } from "@/components/admin/attribute-pages";
import { PageLoading } from "@/components/admin/ui";

export const metadata = { title: "Variant attribute" };

type Props = PageProps<"/admin/catalog/variant-attributes/[id]">;

export default function VariantAttributePage(props: Props) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: Props) {
  return <AttributeEdit kind="variant" param={(await params).id} />;
}
