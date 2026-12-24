import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Heart, MapPin, Package, ShieldCheck, UserRound } from "lucide-react";
import { requireCustomerPage } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "My account", robots: { index: false } };

/** Session-dependent greeting: streams in, so the rest of the page is instant. */
async function Greeting() {
  const { user } = await requireCustomerPage("/account");
  return (
    <>
      <h1 className="display text-4xl sm:text-5xl">
        Hello, <em>{user.firstName}</em>
      </h1>
      <p className="mt-3 text-sm text-taupe-strong">Signed in as {user.email}</p>
    </>
  );
}

export default function AccountPage() {
  const cards = [
    {
      href: "/account/security",
      Icon: ShieldCheck,
      title: "Sign-in & security",
      body: "Change your password and see where you’re signed in.",
    },
    { href: "/wishlist", Icon: Heart, title: "Wishlist", body: "Products you’ve saved for later." },
    { href: "/account/orders", Icon: Package, title: "Orders", body: "Track orders, download invoices and buy again." },
    {
      href: "/account/profile",
      Icon: UserRound,
      title: "Profile",
      body: "Your details, email address and newsletter choice.",
    },
    { href: "/account/addresses", Icon: MapPin, title: "Addresses", body: "Your saved delivery addresses." },
  ];
  return (
    <div>
      <Suspense
        fallback={
          <>
            <h1 className="display text-4xl sm:text-5xl">
              Hello<span className="sr-only"> — loading your account</span>
            </h1>
            <p className="mt-3 h-5 w-56 animate-pulse bg-sand" aria-hidden="true" />
          </>
        }
      >
        <Greeting />
      </Suspense>
      <ul className="mt-10 grid gap-4 sm:grid-cols-2">
        {cards.map(({ href, Icon, title, body }) => (
          <li key={title}>
            <Link
              href={href}
              className="flex h-full gap-4 border border-line bg-ivory p-5 transition-colors hover:border-ink"
            >
              <Icon className="mt-0.5 size-5 shrink-0 stroke-[1.3]" aria-hidden="true" />
              <span>
                <span className="block font-medium text-ink">{title}</span>
                <span className="mt-1 block text-sm text-taupe-strong">{body}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
