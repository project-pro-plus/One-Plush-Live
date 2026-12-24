import Link from "next/link";
import { LineThumb } from "@/components/cart/parts";
import { totalRows, when } from "@/emails/orders";
import { formatCents } from "@/lib/format";
import { CUSTOMER_STATUS, PAYMENT_LABEL } from "@/lib/orders/status";
import type { OrderView } from "@/lib/orders/view";

/** Items and totals, as on the confirmation email. */
export function OrderItems({ order }: { order: OrderView }) {
  return (
    <section aria-labelledby="items">
      <h2 id="items" className="sr-only">
        Items
      </h2>
      <ul className="divide-y divide-line border-y border-line">
        {order.items.map((i) => (
          <li key={i.id} className="flex gap-4 py-5">
            <LineThumb line={i} />
            <div className="min-w-0 flex-1 text-sm">
              <p className="eyebrow text-taupe-strong">{i.brandName}</p>
              <p className="mt-1 leading-snug">{i.slug ? <Link href={`/p/${i.slug}`}>{i.title}</Link> : i.title}</p>
              <p className="mt-0.5 text-xs text-taupe-strong">
                {[i.variant, `Qty ${i.qty}`].filter(Boolean).join(" · ")}
              </p>
              {i.isGift && <p className="mt-0.5 text-xs text-success">Free gift</p>}
              {i.preOrderEtaDays && (
                <p className="mt-0.5 text-xs text-preorder">Pre-order · about {i.preOrderEtaDays} working days</p>
              )}
            </div>
            <span className="text-sm">{i.isGift ? "Free" : formatCents(i.lineCents)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-5 space-y-2 text-sm">
        {totalRows(order).map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4">
            <dt className="text-taupe-strong">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-4 border-t border-line pt-4">
          <dt className="font-medium">Total</dt>
          <dd className="text-xl">{formatCents(order.pricing.totalCents)}</dd>
        </div>
      </dl>
    </section>
  );
}

/** Address, delivery, payment, gift and note. */
export function OrderFacts({ order }: { order: OrderView }) {
  return (
    <dl className="grid gap-8 text-sm sm:grid-cols-2">
      <div>
        <dt className="eyebrow text-taupe-strong">Delivering to</dt>
        <dd className="mt-2 leading-relaxed">
          {order.address.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </dd>
      </div>
      <div className="space-y-6">
        <div>
          <dt className="eyebrow text-taupe-strong">Delivery</dt>
          <dd className="mt-2">
            {order.delivery.method === "express" ? "Express" : "Standard"} · Pronto Lanka · {order.delivery.eta}
          </dd>
        </div>
        <div>
          <dt className="eyebrow text-taupe-strong">Payment</dt>
          <dd className="mt-2">{PAYMENT_LABEL[order.payment.method]}</dd>
        </div>
      </div>
      {order.giftWrap && (
        <div>
          <dt className="eyebrow text-taupe-strong">Gift wrap</dt>
          <dd className="mt-2">{order.giftMessage ? `“${order.giftMessage}”` : "Yes, without a message"}</dd>
        </div>
      )}
      {order.note && (
        <div>
          <dt className="eyebrow text-taupe-strong">Your note</dt>
          <dd className="mt-2">{order.note}</dd>
        </div>
      )}
    </dl>
  );
}

/** Status steps, store messages and the courier's tracking number. */
export function OrderTimeline({ order }: { order: Pick<OrderView, "timeline" | "courier"> }) {
  return (
    <section aria-labelledby="timeline">
      <h2 id="timeline" className="eyebrow text-taupe-strong">
        Progress
      </h2>
      {order.courier.waybill && (
        <p className="mt-4 border border-line bg-ivory p-4 text-sm">
          Pronto Lanka tracking number <strong className="font-medium tracking-wide">{order.courier.waybill}</strong>
          {order.courier.trackingUrl && (
            <>
              {" · "}
              <a
                href={order.courier.trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4"
              >
                Track the parcel<span className="sr-only"> (opens the courier’s site)</span>
              </a>
            </>
          )}
        </p>
      )}
      <ol className="mt-5 space-y-4 border-l border-line pl-5">
        {[...order.timeline].reverse().map((t, i) => (
          <li key={`${t.at}-${i}`} className="relative text-sm">
            <span
              className={`absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full ${i === 0 ? "bg-ink" : "bg-line"}`}
              aria-hidden="true"
            />
            <p className={i === 0 ? "font-medium" : ""}>{t.status ? CUSTOMER_STATUS[t.status] : t.text}</p>
            {t.status && t.text && <p className="text-taupe-strong">{t.text}</p>}
            <p className="text-xs text-taupe-strong">{when(t.at)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
