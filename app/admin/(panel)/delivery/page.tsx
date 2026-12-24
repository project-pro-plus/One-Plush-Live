import { Suspense } from "react";
import { DeliveryTable } from "@/components/admin/delivery-table";
import { Empty, PageHeader, PageLoading } from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { DeliveryZone } from "@/models/Commerce";
import { SL_DISTRICTS } from "@/models/_shared";

export const metadata = { title: "Delivery rates" };

export default function DeliveryPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content />
    </Suspense>
  );
}

const rs = (c: number | null | undefined) => String((c ?? 0) / 100);

async function Content() {
  await openPage("settings:edit");
  const zones = await DeliveryZone.find().lean();
  const order = new Map<string, number>(SL_DISTRICTS.map((d, i) => [d, i]));
  zones.sort((a, b) => (order.get(a.district) ?? 0) - (order.get(b.district) ?? 0));
  return (
    <>
      <PageHeader
        title="Delivery rates"
        description="Pronto Lanka, one flat fee per district. Free delivery over the amount set in Settings applies on top. Express is added to the standard fee."
      />
      {zones.length ? (
        <DeliveryTable
          initial={zones.map((z) => ({
            district: z.district,
            province: z.province,
            fee: rs(z.standard?.baseCents),
            eta: z.standard?.etaDays ?? "",
            express: !!z.express?.available,
            expressFee: rs(z.express?.surchargeCents),
            expressEta: z.express?.etaDays ?? "",
            cod: z.codAvailable !== false,
            active: z.active !== false,
          }))}
        />
      ) : (
        <Empty>No districts yet. Run the seed script to add all 25.</Empty>
      )}
    </>
  );
}
