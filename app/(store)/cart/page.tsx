import type { Metadata } from "next";
import { CartPage } from "@/components/cart/cart-page";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default function Page() {
  return (
    <div className="container-lux pt-10 pb-24" data-no-concierge>
      <h1 className="display mb-10 text-4xl sm:text-5xl">
        Your <em>bag</em>
      </h1>
      <CartPage />
    </div>
  );
}
