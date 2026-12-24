"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { refreshCart, startCart } from "@/lib/store/cart";
import { refreshWishlist } from "@/lib/store/wishlist";

/** Loads the bag and wishlist once, and again after signing in or out, or placing an order. */
export function StoreSync() {
  const pathname = usePathname();
  const previous = useRef<string | null>(null);

  useEffect(() => {
    const from = previous.current;
    previous.current = pathname;
    if (from === null) {
      void startCart();
      void refreshWishlist();
    } else if ([from, pathname].some((p) => p.startsWith("/account"))) {
      void refreshCart();
      void refreshWishlist();
    } else if (pathname.startsWith("/order/")) void refreshCart();
  }, [pathname]);

  return null;
}
