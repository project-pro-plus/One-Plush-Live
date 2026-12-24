import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Download } from "lucide-react";
import { ReorderButton } from "@/components/account/account-forms";
import { OrderFacts, OrderItems, OrderTimeline } from "@/components/order/order-parts";
import { Button } from "@/components/ui/button";
import { when } from "@/emails/orders";
import { requireCustomerPage } from "@/lib/auth/guards";
import { getCustomerOrder } from "@/lib/orders/account";
import { CONFIRMED, CUSTOMER_STATUS } from "@/lib/orders/status";

export const metadata: Metadata = { title: "Order", robots: { index: false } };

/** Private to one client, so nothing here can be prepared in advance. */
export const instant = false;

export default function AccountOrderPage(props: PageProps<"/account/orders/[number]">) {
  return (
    <Suspense fallback={<p className="text-sm text-taupe-strong">Opening your order…</p>}>
      <OrderDetail {...props} />
    </Suspense>
  );
}

async function OrderDetail({ params }: PageProps<"/account/orders/[number]">) {
  const { number } = await params;
  const s = await requireCustomerPage(`/account/orders/${encodeURIComponent(number)}`);
  const order = await getCustomerOrder(s.user.id, number);
  if (!order) notFound();
  const invoice = CONFIRMED.includes(order.status);
  return (
    <div className="space-y-10">
      <div>
        <Link href="/account/orders" className="text-sm text-taupe-strong">
          ← My orders
        </Link>
        <h1 className="display mt-3 text-4xl">{order.orderNumber}</h1>
        <p className="mt-2 text-sm text-taupe-strong">
          {CUSTOMER_STATUS[order.status]} · placed {when(order.placedAt)}
        </p>
        <div className="mt-6 flex flex-wrap items-start gap-3">
          <ReorderButton orderNumber={order.orderNumber} />
          {invoice && (
            <Button asChild variant="outline">
              <a href={`/api/account/orders/${order.orderNumber}/invoice`} download>
                <Download aria-hidden="true" /> Invoice (PDF)
              </a>
            </Button>
          )}
        </div>
      </div>
      <OrderTimeline order={order} />
      <OrderItems order={order} />
      <OrderFacts order={order} />
      {order.status === "delivered" && (
        <p className="border border-line bg-ivory p-5 text-sm">
          Enjoying your order? Reviews help other clients choose — open a product above and write one at the bottom of
          its page.
        </p>
      )}
    </div>
  );
}
