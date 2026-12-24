import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { Listing, ListingHeader } from "@/components/catalog/listing";

export const metadata: Metadata = {
  title: "Pre-Order",
  description:
    "Reserve the newest launches before they arrive. Imported to order and delivered in around 12 working days.",
  alternates: { canonical: "/pre-order" },
};

export default function Page({ searchParams }: PageProps<"/pre-order">) {
  return (
    <div className="container-lux pt-6 pb-24">
      <Breadcrumbs items={[{ name: "Pre-Order", href: "/pre-order" }]} />
      <ListingHeader
        eyebrow="Sourced for you"
        title={
          <>
            Pre-<em>order</em>
          </>
        }
        description="Reserve the newest launches before they arrive. Imported to order and delivered in around 12 working days."
      />
      <Listing scope={{ flag: "preorder" }} searchParams={searchParams} />
    </div>
  );
}
