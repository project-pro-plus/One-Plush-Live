import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { RefreshUntilPaid } from "@/components/checkout/payhere";
import { OrderAccountForm } from "@/components/checkout/order-account-form";
import { OrderFacts, OrderItems, OrderTimeline } from "@/components/order/order-parts";
import { Button } from "@/components/ui/button";
import { when } from "@/emails/orders";
import { whatsappLink } from "@/lib/config/site";
import { getCheckoutSettings } from "@/lib/config/store-settings";
import { isDbConfigured } from "@/lib/db/connect";
import { formatCents } from "@/lib/format";
import { CLOSED, CUSTOMER_STATUS } from "@/lib/orders/status";
import { getOrderByToken, type OrderView } from "@/lib/orders/view";

export const metadata: Metadata = {
  title: "Your order",
  robots: { index: false, follow: false },
  referrer: "no-referrer", // the address of this page is the key to it: never pass it on to other sites
};

/**
 * The address is a secret, so no part of this page can be prepared in advance: it is
 * rendered when it is opened.
 */
export const instant = false;

async function BankDetails({ order }: { order: OrderView }) {
  const { bankTransfer } = await getCheckoutSettings();
  return (
    <section aria-labelledby="bank" className="border border-ink bg-ivory p-6">
      <h2 id="bank" className="font-serif text-2xl font-light">
        Pay by bank transfer
      </h2>
      <p className="mt-3 text-sm leading-relaxed">
        Transfer <strong className="font-medium">{formatCents(order.pricing.totalCents)}</strong> and use{" "}
        <strong className="font-medium">{order.orderNumber}</strong> as the reference
        {order.heldUntil && <> by {when(order.heldUntil)}. After that the order is cancelled</>}.
      </p>
      <p className="mt-4 text-sm whitespace-pre-line">{bankTransfer.instructions}</p>
      <Button asChild variant="outline" className="mt-5">
        <a
          href={whatsappLink(`Hello ONE PLUSH! Here is my bank slip for order ${order.orderNumber}.`)}
          target="_blank"
          rel="noopener noreferrer"
        >
          Send your slip on WhatsApp
        </a>
      </Button>
    </section>
  );
}

/** Online payment not confirmed yet. Coming back from PayHere proves nothing: we wait for its message. */
function PayNow({
  order,
  token,
  justPaid,
  cancelled,
}: {
  order: OrderView;
  token: string;
  justPaid: boolean;
  cancelled: boolean;
}) {
  const failed = order.payment.status === "failed";
  const checking = justPaid && !failed;
  return (
    <section aria-labelledby="pay" className="border border-ink bg-ivory p-6">
      <h2 id="pay" className="font-serif text-2xl font-light">
        {checking ? "Confirming your payment…" : failed ? "Your payment didn’t go through" : "Complete your payment"}
      </h2>
      <p className="mt-3 text-sm leading-relaxed">
        {checking
          ? "This usually takes a few seconds, and this page updates by itself. We’ll also email you."
          : `${failed ? "Nothing was charged. " : cancelled ? "You left the payment page before paying. " : ""}Your items are set aside${
              order.heldUntil ? ` until ${when(order.heldUntil)}` : ""
            }.`}
      </p>
      {justPaid && <RefreshUntilPaid />}
      <Button asChild variant={checking ? "outline" : "default"} className="mt-5">
        <Link href={`/order/${token}/pay`} prefetch={false}>
          {checking ? "I haven’t paid yet" : `Pay ${formatCents(order.pricing.totalCents)}`}
        </Link>
      </Button>
    </section>
  );
}

async function Order({ params, searchParams }: PageProps<"/order/[token]">) {
  const { token } = await params;
  await connection();
  const order = isDbConfigured() ? await getOrderByToken(token) : null;
  if (!order) notFound();
  const closed = CLOSED.includes(order.status);
  const unpaid = order.payment.method === "payhere" && order.status === "pending_payment";
  const { payment } = await searchParams;

  return (
    <>
      <p className="eyebrow text-taupe-strong">Order {order.orderNumber}</p>
      <h1 className="display mt-3 text-4xl sm:text-5xl">
        {closed ? (
          CUSTOMER_STATUS[order.status]
        ) : (
          <>
            Thank you, <em>{order.customer.firstName}</em>
          </>
        )}
      </h1>
      <p className="mt-4 text-sm text-taupe-strong">
        {!closed && `${CUSTOMER_STATUS[order.status]}. `}Placed {when(order.placedAt)}. Order updates go to{" "}
        {order.customer.email}.
      </p>

      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_24rem] lg:gap-16">
        <div className="space-y-10">
          {unpaid && (
            <PayNow order={order} token={token} justPaid={payment === "done"} cancelled={payment === "cancelled"} />
          )}
          {order.payment.method === "bank_transfer" && order.status === "pending_payment" && (
            <BankDetails order={order} />
          )}
          <OrderItems order={order} />
          <OrderFacts order={order} />
          {order.timeline.length > 1 && <OrderTimeline order={order} />}
          {order.status === "delivered" && (
            <section
              id="review"
              aria-labelledby="review-title"
              className="scroll-mt-28 border border-line bg-ivory p-6"
            >
              <h2 id="review-title" className="font-serif text-2xl font-light">
                How was everything?
              </h2>
              <p className="mt-2 text-sm text-taupe-strong">A short review helps other clients choose.</p>
              <ul className="mt-4 space-y-2 text-sm">
                {order.items
                  .filter((i) => i.slug && !i.isGift)
                  .map((i) => (
                    <li key={i.id}>
                      <Link href={`/p/${i.slug}#reviews`} className="underline underline-offset-4">
                        Review {i.brandName} {i.title}
                      </Link>
                    </li>
                  ))}
              </ul>
            </section>
          )}
          <Button asChild variant="outline">
            <Link href="/">Continue shopping</Link>
          </Button>
        </div>

        {order.isGuest && !closed && (
          <aside aria-labelledby="account" className="h-fit bg-ivory p-6 sm:p-8">
            <h2 id="account" className="font-serif text-2xl font-light">
              Save this order to an account
            </h2>
            <p className="mt-3 mb-6 text-sm leading-relaxed text-taupe-strong">
              Choose a password and we’ll email {order.customer.email} a link to confirm it’s you.
            </p>
            <OrderAccountForm token={token} email={order.customer.email} />
          </aside>
        )}
      </div>
    </>
  );
}

export default function OrderPage({ params, searchParams }: PageProps<"/order/[token]">) {
  return (
    <div className="container-lux pt-10 pb-24" data-no-concierge>
      <Suspense
        fallback={
          <p className="py-20 text-center text-sm text-taupe-strong" role="status">
            Opening your order…
          </p>
        }
      >
        <Order params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
