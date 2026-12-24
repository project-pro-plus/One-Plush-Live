import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { Listing, ListingHeader } from "@/components/catalog/listing";

export const metadata: Metadata = {
  title: "Best Sellers",
  description: "The formulas our clients reorder — skincare, makeup and fragrance that earned their place.",
  alternates: { canonical: "/best-sellers" },
};

export default function Page({ searchParams }: PageProps<"/best-sellers">) {
  return (
    <div className="container-lux pt-6 pb-24">
      <Breadcrumbs items={[{ name: "Best Sellers", href: "/best-sellers" }]} />
      <ListingHeader
        eyebrow="Most loved"
        title={
          <>
            Best <em>sellers</em>
          </>
        }
        description="The formulas our clients reorder — skincare, makeup and fragrance that earned their place."
      />
      <Listing scope={{ flag: "best" }} searchParams={searchParams} />
    </div>
  );
}
