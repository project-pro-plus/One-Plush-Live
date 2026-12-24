import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CheckoutForm, type CheckoutCustomer } from "@/components/checkout/checkout-form";
import { readSession } from "@/lib/auth/session";
import { getQuote } from "@/lib/cart/service";
import { currentCartOwner } from "@/lib/cart/session";
import { EMPTY_CART } from "@/lib/cart/types";
import { isDbConfigured } from "@/lib/db/connect";
import { User } from "@/models/User";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

async function customer(): Promise<CheckoutCustomer | null> {
  const s = await readSession("customer");
  if (!s) return null;
  const u = await User.findById(s.user.id).select("email firstName lastName phone addresses").lean();
  if (!u) return null;
  return {
    email: u.email,
    firstName: u.firstName,
    lastName: u.lastName,
    phone: u.phone ?? "",
    addresses: u.addresses.map((a) => ({
      id: String((a as unknown as { _id: unknown })._id),
      isDefault: a.isDefault,
      firstName: a.firstName,
      lastName: a.lastName,
      phone: a.phone,
      line1: a.line1,
      line2: a.line2 ?? "",
      city: a.city,
      district: a.district,
      postalCode: a.postalCode ?? "",
      landmark: a.landmark ?? "",
    })),
  };
}

/** Bag, session and prices are read per request, so this part streams in. */
async function Checkout() {
  await connection();
  const [who, owner] = await Promise.all([customer(), currentCartOwner()]);
  const address = who?.addresses.find((a) => a.isDefault) ?? who?.addresses[0];
  const quote = isDbConfigured()
    ? await getQuote(owner, { district: address?.district ?? null, delivery: "standard", payment: null })
    : { cart: EMPTY_CART, totals: null, delivery: [], payments: [] };
  // Next keeps visited pages alive; the key starts a fresh form after signing in or out,
  // or when the address book has changed.
  const key = who ? [who.email, ...who.addresses.map((a) => a.id)].join() : "guest";
  return <CheckoutForm key={key} initial={quote} customer={who} />;
}

export default function CheckoutPage() {
  return (
    <div className="container-lux pt-10 pb-24" data-no-concierge>
      <h1 className="display mb-10 text-4xl sm:text-5xl">Checkout</h1>
      <Suspense
        fallback={
          <p className="py-20 text-center text-sm text-taupe-strong" role="status">
            Preparing your checkout…
          </p>
        }
      >
        <Checkout />
      </Suspense>
    </div>
  );
}
