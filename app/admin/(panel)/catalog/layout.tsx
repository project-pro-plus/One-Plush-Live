import { Suspense } from "react";
import { CatalogTabs } from "@/components/admin/catalog-tabs";

export default function CatalogLayout({ children }: LayoutProps<"/admin/catalog">) {
  return (
    <>
      <Suspense fallback={<div className="mb-6 h-11 border-b border-line" />}>
        <CatalogTabs />
      </Suspense>
      {children}
    </>
  );
}
