import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { Listing, ListingHeader } from "@/components/catalog/listing";

export const metadata: Metadata = {
  title: "New In",
  description:
    "The latest arrivals at ONE PLUSH — fresh launches and new-season favourites from the world’s most-loved beauty brands.",
  alternates: { canonical: "/new-in" },
};

export default function Page({ searchParams }: PageProps<"/new-in">) {
  return (
    <div className="container-lux pt-6 pb-24">
      <Breadcrumbs items={[{ name: "New In", href: "/new-in" }]} />
      <ListingHeader
        eyebrow="Just landed"
        title={
          <>
            New <em>in</em>
          </>
        }
        description="The latest arrivals at ONE PLUSH — fresh launches and new-season favourites from the world’s most-loved beauty brands."
      />
      <Listing scope={{ flag: "new" }} searchParams={searchParams} />
    </div>
  );
}
