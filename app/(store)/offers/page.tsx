import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { Listing, ListingHeader } from "@/components/catalog/listing";

export const metadata: Metadata = {
  title: "Offers",
  description: "Authentic beauty at a softer price — every product currently on sale, while stocks last.",
  alternates: { canonical: "/offers" },
};

export default function Page({ searchParams }: PageProps<"/offers">) {
  return (
    <div className="container-lux pt-6 pb-24">
      <Breadcrumbs items={[{ name: "Offers", href: "/offers" }]} />
      <ListingHeader
        eyebrow="Limited time"
        title={
          <>
            Current <em>offers</em>
          </>
        }
        description="Authentic beauty at a softer price — every product currently on sale, while stocks last."
      />
      <Listing scope={{ flag: "sale" }} searchParams={searchParams} />
    </div>
  );
}
