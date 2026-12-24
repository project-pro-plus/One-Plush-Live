import type { Metadata } from "next";
import { Suspense } from "react";
import { AddressButtons } from "@/components/checkout/address-buttons";
import { requireCustomerPage } from "@/lib/auth/guards";
import { User } from "@/models/User";

export const metadata: Metadata = { title: "Addresses", robots: { index: false } };

async function AddressList() {
  const session = await requireCustomerPage("/account/addresses");
  const user = await User.findById(session.user.id).select("addresses").lean();
  if (!user?.addresses.length)
    return (
      <p className="mt-8 border-y border-line py-12 text-center text-sm text-taupe-strong">
        No saved addresses yet. Tick “Save this address” at checkout and it will appear here.
      </p>
    );
  return (
    <ul className="mt-8 grid gap-4 sm:grid-cols-2">
      {user.addresses.map((a) => {
        const id = String((a as unknown as { _id: unknown })._id);
        return (
          <li key={id} className="border border-line bg-ivory p-5 text-sm leading-relaxed">
            <p className="font-medium">
              {a.firstName} {a.lastName}
            </p>
            <p>{[a.line1, a.line2].filter(Boolean).join(", ")}</p>
            <p>
              {[a.city, a.postalCode].filter(Boolean).join(" ")}, {a.district}
            </p>
            <p className="text-taupe-strong">{a.phone}</p>
            <AddressButtons id={id} isDefault={a.isDefault} name={a.line1} />
          </li>
        );
      })}
    </ul>
  );
}

export default function AddressesPage() {
  return (
    <div>
      <h1 className="display text-4xl">
        Saved <em>addresses</em>
      </h1>
      <Suspense fallback={<p className="mt-8 text-sm text-taupe-strong">Loading your addresses…</p>}>
        <AddressList />
      </Suspense>
    </div>
  );
}
