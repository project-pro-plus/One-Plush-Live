import type { Metadata } from "next";
import { WishlistPage } from "@/components/store/wishlist-page";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default function Page() {
  return (
    <div className="container-lux pt-10 pb-24">
      <h1 className="display mb-10 text-4xl sm:text-5xl">
        Your <em>wishlist</em>
      </h1>
      <WishlistPage />
    </div>
  );
}
