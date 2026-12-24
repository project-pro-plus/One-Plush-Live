import { Suspense } from "react";
import { ManualOrderForm } from "@/components/admin/manual-order-form";
import { PageHeader, PageLoading } from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { getCheckoutSettings } from "@/lib/config/store-settings";

export const metadata = { title: "New order" };

export default function NewOrderPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <NewOrderContent />
    </Suspense>
  );
}

async function NewOrderContent() {
  await openPage("orders:update");
  const s = await getCheckoutSettings();
  return (
    <>
      <PageHeader
        back={{ href: "/admin/orders", label: "Orders" }}
        title="New order"
        description="For orders taken by phone, WhatsApp or in person. The customer gets the same emails and order page as a website order."
      />
      <ManualOrderForm codEnabled={s.cod.enabled} bankEnabled={s.bankTransfer.enabled} />
    </>
  );
}
