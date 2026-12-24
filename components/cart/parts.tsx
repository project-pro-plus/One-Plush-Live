"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { AlertCircle, Gift, Loader2, Minus, Plus, Tag, X } from "lucide-react";
import { cn } from "cn";
import { inputClass } from "@/components/auth/fields";
import { MediaImage } from "@/components/media/media-image";
import { ProductArt } from "@/components/store/product-art";
import type { CartLineView, CartView, Totals } from "@/lib/cart/types";
import { formatCents } from "@/lib/format";
import { applyCode, removeFromBag, saveForLater, setGiftWrap, setQty, useCart } from "@/lib/store/cart";

/** Pieces shared by the slide-out bag, the bag page and checkout. */

export function LineThumb({ line, className }: { line: Pick<CartLineView, "image" | "art">; className?: string }) {
  return (
    <div className={cn("relative h-24 w-20 shrink-0 overflow-hidden bg-sand", className)}>
      {line.image ? (
        <MediaImage asset={line.image} sizes="80px" fill alt="" className="object-cover" />
      ) : (
        <ProductArt art={line.art} />
      )}
    </div>
  );
}

export function CartLineRow({ line, onNavigate }: { line: CartLineView; onNavigate?: () => void }) {
  const name = line.variant ? `${line.title}, ${line.variant}` : line.title;
  const step = "grid size-10 place-items-center disabled:text-taupe";
  return (
    <li className="flex gap-4 py-5">
      <LineThumb line={line} className={cn(line.issue && "opacity-50")} />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="eyebrow text-taupe-strong">{line.brandName}</p>
            <Link href={`/p/${line.slug}`} onClick={onNavigate} className="mt-1 block text-sm leading-snug">
              {line.title}
            </Link>
            {line.variant && <p className="mt-0.5 text-xs text-taupe-strong">{line.variant}</p>}
            {line.preOrderEtaDays && (
              <p className="mt-0.5 text-xs text-preorder">Pre-order · about {line.preOrderEtaDays} working days</p>
            )}
            {line.issue && (
              <p className="mt-0.5 text-xs text-danger">
                {line.issue === "sold_out" ? "Sold out" : "No longer available"}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => removeFromBag(line.variantId)}
            className="-mt-2 -mr-2 grid size-10 shrink-0 place-items-center text-taupe-strong hover:text-ink"
            aria-label={`Remove ${name} from bag`}
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-3">
          {!line.issue && (
            <div className="flex items-center border border-line" role="group" aria-label={`Quantity of ${name}`}>
              <button
                type="button"
                disabled={line.qty <= 1}
                onClick={() => setQty(line.variantId, line.qty - 1)}
                className={step}
                aria-label="Decrease quantity"
              >
                <Minus className="size-3" />
              </button>
              <span className="w-7 text-center text-sm tabular-nums" aria-live="polite">
                {line.qty}
              </span>
              <button
                type="button"
                disabled={line.qty >= line.maxQty}
                onClick={() => setQty(line.variantId, line.qty + 1)}
                className={step}
                aria-label="Increase quantity"
              >
                <Plus className="size-3" />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => saveForLater(line.variantId)}
            className="min-h-10 text-xs text-taupe-strong underline underline-offset-4 hover:text-ink"
          >
            Save for later<span className="sr-only">: {name}</span>
          </button>
          {!line.issue && (
            <span className="ml-auto text-right text-sm font-medium">
              {line.compareAtCents && (
                <s className="mr-2 text-xs font-normal text-taupe-strong">
                  <span className="sr-only">was </span>
                  {formatCents(line.compareAtCents * line.qty)}
                </s>
              )}
              {formatCents(line.lineTotalCents)}
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

/** Problems with the last change, and anything that moved while the shopper was away. */
export function CartNotices({ className }: { className?: string }) {
  const { error, view } = useCart();
  if (!error && !view.notices.length) return null;
  return (
    <div className={cn("space-y-1.5 text-sm", className)} role="status">
      {error && (
        <p className="flex gap-2 text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
      {view.notices.map((n) => (
        <p key={n} className="text-preorder">
          {n}
        </p>
      ))}
    </div>
  );
}

export function FreeDeliveryBar({ cart }: { cart: CartView }) {
  const threshold = cart.freeDeliveryThresholdCents;
  if (!threshold || !cart.count) return null;
  const goods = cart.subtotalCents - cart.discountCents;
  const left = cart.freeDelivery ? 0 : Math.max(0, threshold - goods);
  const progress = left ? Math.min(100, (goods / threshold) * 100) : 100;
  return (
    <div>
      <p className="text-xs text-taupe-strong" aria-live="polite">
        {left ? (
          <>
            You’re <strong className="font-medium text-ink">{formatCents(left)}</strong> away from free island-wide
            delivery
          </>
        ) : (
          <strong className="font-medium text-success">You’ve unlocked free island-wide delivery</strong>
        )}
      </p>
      <div
        className="mt-2.5 h-[3px] w-full bg-line"
        role="progressbar"
        aria-label="Progress towards free delivery"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
      >
        <div className="h-full bg-brand-accent transition-[width] duration-700" style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}

export function CouponForm() {
  const { view, pending } = useCart();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = useId();

  if (view.coupon) {
    return (
      <div className="text-sm">
        <div className="flex items-center gap-2">
          <Tag className="size-4 shrink-0 stroke-[1.4]" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <strong className="font-medium">{view.coupon.code}</strong>
            {view.coupon.label && <span className="text-taupe-strong"> · {view.coupon.label}</span>}
          </span>
          <button
            type="button"
            onClick={() => applyCode(null)}
            className="min-h-10 text-xs text-taupe-strong underline underline-offset-4 hover:text-ink"
          >
            Remove<span className="sr-only"> code {view.coupon.code}</span>
          </button>
        </div>
        {view.coupon.problem && <p className="mt-1 text-xs text-danger">{view.coupon.problem}</p>}
      </div>
    );
  }

  async function apply() {
    const value = code.trim();
    if (!value) return;
    setBusy(true);
    setError(null);
    const problem = await applyCode(value);
    if (problem) setError(problem);
    else setCode("");
    setBusy(false);
  }

  return (
    <div>
      <label htmlFor={id} className="text-xs text-taupe-strong">
        Promo code
      </label>
      <div className="mt-1.5 flex gap-2">
        <input
          id={id}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault(); // inside the checkout form, Enter must not place the order
            void apply();
          }}
          autoComplete="off"
          autoCapitalize="characters"
          maxLength={40}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          className={cn(inputClass, "h-11 uppercase")}
        />
        <button
          type="button"
          onClick={apply}
          disabled={busy || pending > 0}
          className="h-11 shrink-0 border border-ink px-5 text-xs tracking-[0.14em] uppercase hover:bg-ink hover:text-cream disabled:opacity-50"
        >
          {busy ? <Loader2 className="size-4 animate-spin" aria-label="Checking" /> : "Apply"}
        </button>
      </div>
      {error && (
        <p id={`${id}-err`} role="alert" className="mt-1.5 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function GiftWrap() {
  const { view } = useCart();
  // Remounted when the saved message changes elsewhere, so the field always starts from the server's copy.
  return view.giftWrapAvailable ? <GiftWrapFields key={view.giftMessage} view={view} /> : null;
}

function GiftWrapFields({ view }: { view: CartView }) {
  const [message, setMessage] = useState(view.giftMessage);
  const id = useId();
  return (
    <div className="border border-line bg-ivory/60 p-5">
      <label className="flex cursor-pointer items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={view.giftWrap}
          onChange={(e) => setGiftWrap(e.target.checked, message)}
          className="size-[1.125rem] accent-ink"
        />
        <Gift className="size-4 stroke-[1.4]" aria-hidden="true" />
        <span className="flex-1">Add gift wrap</span>
        <span className="text-taupe-strong">{view.giftWrapFeeCents ? formatCents(view.giftWrapFeeCents) : "Free"}</span>
      </label>
      {view.giftWrap && (
        <div className="mt-4">
          <label htmlFor={id} className="text-xs text-taupe-strong">
            Gift message (optional)
          </label>
          <textarea
            id={id}
            rows={3}
            maxLength={300}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onBlur={() => message !== view.giftMessage && setGiftWrap(true, message)}
            className={cn(inputClass, "mt-1.5 h-auto py-3")}
          />
        </div>
      )}
    </div>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: "good" }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <dt className="text-taupe-strong">{label}</dt>
      <dd className={cn("text-right", tone === "good" && "text-success")}>{value}</dd>
    </div>
  );
}

/** `totals` is null until a district is known: delivery can't be priced before that. */
export function SummaryRows({ cart, totals, express }: { cart: CartView; totals: Totals | null; express?: boolean }) {
  const beforeDelivery = cart.subtotalCents - cart.discountCents + (cart.giftWrap ? cart.giftWrapFeeCents : 0);
  return (
    <dl className="space-y-2.5">
      <Row label="Subtotal" value={formatCents(cart.subtotalCents)} />
      {cart.promotions.map((p) => (
        <Row key={p.label} label={p.label} value={`− ${formatCents(p.amountCents)}`} tone="good" />
      ))}
      {!!cart.coupon?.amountCents && (
        <Row label={`Code ${cart.coupon.code}`} value={`− ${formatCents(cart.coupon.amountCents)}`} tone="good" />
      )}
      {cart.gift && <Row label={`Free gift: ${cart.gift.brandName} ${cart.gift.title}`} value="Free" tone="good" />}
      {cart.giftWrap && (
        <Row label="Gift wrap" value={cart.giftWrapFeeCents ? formatCents(cart.giftWrapFeeCents) : "Free"} />
      )}
      <Row
        label={express ? "Express delivery" : "Delivery"}
        value={totals ? (totals.deliveryCents ? formatCents(totals.deliveryCents) : "Free") : "Choose a district"}
      />
      {!!totals?.codFeeCents && <Row label="Cash on delivery fee" value={formatCents(totals.codFeeCents)} />}
      {!!totals?.taxCents && !totals.taxIncluded && <Row label="VAT" value={formatCents(totals.taxCents)} />}
      <div className="flex items-baseline justify-between gap-4 border-t border-line pt-4">
        <dt className="text-sm font-medium">{totals ? "Total" : "Total before delivery"}</dt>
        <dd className="text-xl" aria-live="polite">
          {formatCents(totals ? totals.totalCents : beforeDelivery)}
        </dd>
      </div>
      {!!totals?.taxCents && totals.taxIncluded && (
        <p className="text-xs text-taupe-strong">Includes {formatCents(totals.taxCents)} VAT</p>
      )}
    </dl>
  );
}
