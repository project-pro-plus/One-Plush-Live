"use client";

import Link from "next/link";
import { Loader2, ShoppingBag } from "lucide-react";
import { CartLineRow, CartNotices, FreeDeliveryBar } from "@/components/cart/parts";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { formatCents } from "@/lib/format";
import { useCart } from "@/lib/store/cart";
import { openOverlay, useOverlay } from "@/lib/store/ui";

/** Slide-out bag. */
export function MiniCart() {
  const open = useOverlay() === "bag";
  const { view, ready, pending } = useCart();
  const close = () => openOverlay(null);
  const empty = !view.lines.length;

  return (
    <Sheet open={open} onOpenChange={(o) => openOverlay(o ? "bag" : null)}>
      <SheetContent side="right" className="w-full gap-0 border-line bg-cream p-0 sm:max-w-md">
        <div className="flex h-[var(--header-h)] shrink-0 items-center gap-3 border-b border-line px-6">
          <SheetTitle className="font-serif text-2xl font-light">
            Your bag <span className="font-sans text-sm text-taupe-strong">({view.count})</span>
          </SheetTitle>
          {pending > 0 && <Loader2 className="size-4 animate-spin text-taupe-strong" aria-label="Updating" />}
          <SheetDescription className="sr-only">Items in your shopping bag</SheetDescription>
        </div>
        <CartNotices className="shrink-0 border-b border-line px-6 py-3" />

        {empty ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-5 px-8 text-center">
            {!ready || pending > 0 ? (
              <p className="text-sm text-taupe-strong">Loading your bag…</p>
            ) : (
              <>
                <ShoppingBag className="size-10 stroke-[1] text-taupe" aria-hidden="true" />
                <p className="font-serif text-3xl font-light">Your bag is empty</p>
                <p className="max-w-xs text-sm text-taupe-strong">
                  Browse our best sellers, or pick up where you left off.
                </p>
                <Button asChild className="mt-2">
                  <Link href="/best-sellers" onClick={close}>
                    Shop best sellers
                  </Link>
                </Button>
                {view.saved.length > 0 && (
                  <Link href="/cart" onClick={close} className="link-lux text-sm">
                    {view.saved.length} saved for later
                  </Link>
                )}
              </>
            )}
          </div>
        ) : (
          <>
            <div className="shrink-0 border-b border-line px-6 py-4 empty:hidden">
              <FreeDeliveryBar cart={view} />
            </div>
            <ul className="flex-1 divide-y divide-line overflow-y-auto px-6">
              {view.lines.map((l) => (
                <CartLineRow key={l.variantId} line={l} onNavigate={close} />
              ))}
            </ul>
            <div className="shrink-0 space-y-4 border-t border-line bg-ivory px-6 py-6">
              <div className="flex items-baseline justify-between">
                <span className="eyebrow">Subtotal</span>
                <span className="font-medium">{formatCents(view.subtotalCents - view.discountCents)}</span>
              </div>
              <p className="text-xs text-taupe-strong">
                {view.discountCents > 0 ? "Includes your savings. " : ""}
                {view.gift ? `Free gift: ${view.gift.title}. ` : ""}Delivery is added at checkout.
              </p>
              <div className="grid gap-2">
                {view.count > 0 && (
                  <Button asChild>
                    <Link href="/checkout" onClick={close}>
                      Checkout
                    </Link>
                  </Button>
                )}
                <Button asChild variant="outline">
                  <Link href="/cart" onClick={close}>
                    View bag
                  </Link>
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
