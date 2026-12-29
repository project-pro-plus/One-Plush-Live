import { Suspense } from "react";
import { AttributeList } from "@/components/admin/attribute-pages";
import { PageLoading } from "@/components/admin/ui";

export const metadata = { title: "Variant attributes" };

export default function VariantAttributesPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <AttributeList kind="variant" />
    </Suspense>
  );
}
