import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { Listing, ListingHeader } from "@/components/catalog/listing";
import { getStoreContent } from "@/lib/content/site";

const description =
  "Already in Sri Lanka and ready to send — authentic skincare, makeup and fragrance, delivered island-wide.";

export const metadata: Metadata = {
  title: "Ready Stock",
  description,
  alternates: { canonical: "/ready-stock" },
  openGraph: { title: "Ready Stock", description, url: "/ready-stock" },
};

/** Every product in stock locally (no pre-orders), with filters, sorting and pages. */
export default async function ReadyStockPage({ searchParams }: PageProps<"/ready-stock">) {
  const { settings } = await getStoreContent();
  return (
    <div className="container-lux pt-6 pb-24">
      <Breadcrumbs items={[{ name: "Ready Stock", href: "/ready-stock" }]} />
      <ListingHeader
        eyebrow="In stock locally"
        title={
          <>
            Ready <em>stock</em>
          </>
        }
        description={`Already here and ready to send — dispatched in ${settings.readyToDispatchDays}, island-wide.`}
      />
      <Listing scope={{ flag: "ready" }} searchParams={searchParams} />
    </div>
  );
}
