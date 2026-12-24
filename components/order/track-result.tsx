"use client";

import { formatWhen as when } from "@/lib/format";
import { CUSTOMER_STATUS } from "@/lib/orders/status";
import type { TrackView } from "@/lib/orders/track";

export function TrackResultView({ order }: { order: TrackView }) {
  return (
    <section aria-live="polite" className="border border-line bg-ivory p-6">
      <p className="eyebrow text-taupe-strong">{order.orderNumber}</p>
      <h2 className="mt-2 font-serif text-3xl font-light">{CUSTOMER_STATUS[order.status]}</h2>
      <p className="mt-1 text-sm text-taupe-strong">
        Placed {when(order.placedAt)} · to {order.city}
      </p>
      {order.courier.waybill && (
        <p className="mt-5 text-sm">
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
      <ol className="mt-6 space-y-4 border-l border-line pl-5">
        {[...order.timeline].reverse().map((t, i) => (
          <li key={`${t.at}-${i}`} className="relative text-sm">
            <span
              className={`absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full ${i === 0 ? "bg-ink" : "bg-line"}`}
              aria-hidden="true"
            />
            <p className={i === 0 ? "font-medium" : ""}>{t.status ? CUSTOMER_STATUS[t.status] : t.text}</p>
            <p className="text-xs text-taupe-strong">{when(t.at)}</p>
          </li>
        ))}
      </ol>
      <ul className="mt-6 border-t border-line pt-4 text-sm text-taupe-strong">
        {order.items.map((i) => (
          <li key={i.title}>
            {i.qty} × {i.title}
          </li>
        ))}
      </ul>
    </section>
  );
}
