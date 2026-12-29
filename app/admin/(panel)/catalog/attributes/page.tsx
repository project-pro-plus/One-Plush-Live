import { Suspense } from "react";
import { AttributeList } from "@/components/admin/attribute-pages";
import { PageLoading } from "@/components/admin/ui";

export const metadata = { title: "Filter attributes" };

export default function FilterAttributesPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <AttributeList kind="filter" />
    </Suspense>
  );
}
