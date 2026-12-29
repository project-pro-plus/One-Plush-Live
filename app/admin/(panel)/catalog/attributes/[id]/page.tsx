import { Suspense } from "react";
import { AttributeEdit } from "@/components/admin/attribute-pages";
import { PageLoading } from "@/components/admin/ui";

export const metadata = { title: "Filter attribute" };

type Props = PageProps<"/admin/catalog/attributes/[id]">;

export default function FilterAttributePage(props: Props) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: Props) {
  return <AttributeEdit kind="filter" param={(await params).id} />;
}
