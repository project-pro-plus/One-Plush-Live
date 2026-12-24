import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PayHereForm } from "@/components/checkout/payhere";
import { SITE_URL } from "@/emails/layout";
import { isDbConfigured } from "@/lib/db/connect";
import { formatCents } from "@/lib/format";
import { getOrderByToken } from "@/lib/orders/view";
import { checkoutForm, payHereConfig } from "@/lib/payments/payhere";

export const metadata: Metadata = {
  title: "Payment",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export const instant = false; // the address is a secret: nothing here is prepared in advance

async function Pay({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  await connection();
  const order = isDbConfigured() ? await getOrderByToken(token) : null;
  if (!order) notFound();
  const config = payHereConfig();
  const canPay = order.payment.method === "payhere" && order.status === "pending_payment";
  if (!canPay || !config) redirect(`/order/${token}`);
  return (
    <>
      <p className="eyebrow text-taupe-strong">Order {order.orderNumber}</p>
      <h1 className="display mt-3 text-4xl sm:text-5xl">
        Taking you to <em>PayHere</em>
      </h1>
      <p className="mx-auto mt-4 mb-8 max-w-md text-sm leading-relaxed text-taupe-strong">
        You’ll pay {formatCents(order.pricing.totalCents)} on PayHere’s secure page and come straight back here. We
        never see your card details.
      </p>
      <PayHereForm {...checkoutForm(config, order, SITE_URL, token)} />
    </>
  );
}

export default function PayPage({ params }: PageProps<"/order/[token]/pay">) {
  return (
    <div className="container-lux py-20 text-center" data-no-concierge>
      <Suspense fallback={<p className="text-sm text-taupe-strong">Preparing your payment…</p>}>
        <Pay params={params} />
      </Suspense>
    </div>
  );
}
