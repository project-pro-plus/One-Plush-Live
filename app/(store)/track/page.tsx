import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TrackForm } from "@/components/order/track-form";

export const metadata: Metadata = {
  title: "Track your order",
  description: "Check the progress of your ONE PLUSH order with your order number and email or phone.",
  alternates: { canonical: "/track" },
};

export default function TrackPage(props: PageProps<"/track">) {
  return (
    <div className="container-lux flex justify-center py-12 sm:py-20">
      <div className="w-full max-w-lg">
        <p className="eyebrow text-taupe-strong">Orders</p>
        <h1 className="display mt-3 text-4xl sm:text-5xl">
          Track your <em>order</em>
        </h1>
        <p className="mt-4 mb-8 text-sm leading-relaxed text-taupe-strong">
          Signed in? Your orders are under{" "}
          <Link href="/account/orders" className="text-ink underline underline-offset-4">
            My account
          </Link>
          .
        </p>
        <Suspense fallback={<TrackForm initialOrder="" />}>
          <WithQuery {...props} />
        </Suspense>
      </div>
    </div>
  );
}

/** The QR code on invoices and parcels opens /track?order=OP-…: the number is filled in. */
async function WithQuery({ searchParams }: PageProps<"/track">) {
  const raw = (await searchParams).order;
  const order = (Array.isArray(raw) ? raw[0] : raw) ?? "";
  return <TrackForm initialOrder={/^OP-\d{4}-\d{6}$/i.test(order) ? order.toUpperCase() : ""} />;
}
