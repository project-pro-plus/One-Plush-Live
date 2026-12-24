import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { when } from "@/emails/orders";
import { requireCustomerPage } from "@/lib/auth/guards";
import { formatCents } from "@/lib/format";
import { listCustomerOrders } from "@/lib/orders/account";
import { CUSTOMER_STATUS } from "@/lib/orders/status";

export const metadata: Metadata = { title: "My orders", robots: { index: false } };

export default function OrdersPage(props: PageProps<"/account/orders">) {
  return (
    <Suspense fallback={<p className="text-sm text-taupe-strong">Loading your orders…</p>}>
      <Orders {...props} />
    </Suspense>
  );
}

async function Orders({ searchParams }: PageProps<"/account/orders">) {
  const s = await requireCustomerPage("/account/orders");
  const raw = (await searchParams).page;
  const page = Math.max(1, Math.min(500, Number(Array.isArray(raw) ? raw[0] : raw) || 1));
  const per = 10;
  const { rows, total } = await listCustomerOrders(s.user.id, page, per);
  const pages = Math.ceil(total / per);
  return (
    <div>
      <h1 className="display text-4xl">My orders</h1>
      {rows.length === 0 ? (
        <div className="mt-8 border border-line bg-ivory p-8 text-sm">
          <p>You haven’t placed an order yet.</p>
          <Link href="/" className="mt-4 inline-block underline underline-offset-4">
            Start shopping
          </Link>
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-line border-y border-line">
          {rows.map((o) => (
            <li key={o.orderNumber}>
              <Link
                href={`/account/orders/${o.orderNumber}`}
                className="grid gap-1 py-5 transition-colors hover:bg-ivory sm:grid-cols-[1fr_auto] sm:px-3"
              >
                <span>
                  <span className="block font-medium">{o.orderNumber}</span>
                  <span className="block text-sm text-taupe-strong">
                    {when(o.placedAt)} · {o.items} {o.items === 1 ? "item" : "items"}
                    {o.firstItem ? ` · ${o.firstItem}${o.items > 1 ? " and more" : ""}` : ""}
                  </span>
                </span>
                <span className="text-sm sm:text-right">
                  <span className="block">{formatCents(o.totalCents)}</span>
                  <span className="block text-taupe-strong">{CUSTOMER_STATUS[o.status]}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-6 flex items-center gap-4 text-sm">
          {page > 1 && <Link href={`/account/orders?page=${page - 1}`}>← Newer</Link>}
          <span className="text-taupe-strong">
            Page {page} of {pages}
          </span>
          {page < pages && <Link href={`/account/orders?page=${page + 1}`}>Older →</Link>}
        </nav>
      )}
    </div>
  );
}
