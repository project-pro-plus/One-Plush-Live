"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown, ShieldCheck } from "lucide-react";
import { CheckboxField, FormAlert, inputClass, SubmitButton, TextField } from "@/components/auth/fields";
import { Turnstile } from "@/components/auth/turnstile";
import { CartNotices, CouponForm, GiftWrap, LineThumb, SummaryRows } from "@/components/cart/parts";
import { ChoiceCard, SelectField, Step } from "@/components/checkout/fields";
import { Button } from "@/components/ui/button";
import { placeOrderAction } from "@/lib/actions/checkout";
import type { Quote } from "@/lib/cart/types";
import { PROVINCE_NAMES, PROVINCES, provinceOf, townsOf } from "@/lib/config/geo";
import { formatCents } from "@/lib/format";
import { cartSettled, receiveCart, useCart } from "@/lib/store/cart";
import { fetchQuote } from "@/lib/store/quote";
import { checkoutSchema, type CheckoutData, type CheckoutInput } from "@/lib/validation/checkout";

export type SavedAddress = {
  id: string;
  isDefault: boolean;
  firstName: string;
  lastName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  district: string;
  postalCode: string;
  landmark: string;
};
export type CheckoutCustomer = {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  addresses: SavedAddress[];
};

const OTHER = "__other";
const ADDRESS_KEYS = [
  "firstName",
  "lastName",
  "phone",
  "line1",
  "line2",
  "city",
  "district",
  "postalCode",
  "landmark",
] as const;

export function CheckoutForm({ initial, customer }: { initial: Quote; customer: CheckoutCustomer | null }) {
  const start = customer?.addresses.find((a) => a.isDefault) ?? customer?.addresses[0] ?? null;
  const form = useForm<CheckoutInput, unknown, CheckoutData>({
    resolver: zodResolver(checkoutSchema),
    mode: "onTouched",
    defaultValues: {
      email: customer?.email ?? "",
      phone: start?.phone ?? customer?.phone ?? "",
      firstName: start?.firstName ?? customer?.firstName ?? "",
      lastName: start?.lastName ?? customer?.lastName ?? "",
      line1: start?.line1 ?? "",
      line2: start?.line2 ?? "",
      city: start?.city ?? "",
      district: start?.district ?? "",
      postalCode: start?.postalCode ?? "",
      landmark: start?.landmark ?? "",
      delivery: "standard",
      note: "",
      saveAddress: false,
      // Filled in when the order is placed.
      expectedTotalCents: 0,
      checkoutKey: "00000000-0000-4000-8000-000000000000",
    },
  });
  const { register, setValue, setError, handleSubmit, control, formState } = form;
  const e = formState.errors;
  const district = useWatch({ control, name: "district" });
  const city = useWatch({ control, name: "city" });
  const delivery = useWatch({ control, name: "delivery" });
  const payment = useWatch({ control, name: "payment" });

  const [addressId, setAddressId] = useState(start?.id ?? "new");
  const [province, setProvince] = useState(start ? (provinceOf(start.district) ?? "") : "");
  const [otherTown, setOtherTown] = useState(!!start && !townsOf(start.district).includes(start.city));

  /* Prices always come from the server: asked again when a choice or the bag changes. */
  const { version, ready, view } = useCart();
  const [quote, setQuote] = useState(initial);
  const [stale, setStale] = useState(false); // the total on screen is not final yet
  useEffect(() => {
    if (!ready) return; // the page arrived priced; the bag's first answer triggers the first check
    const ctrl = new AbortController();
    const mark = setTimeout(() => setStale(true), 0);
    void fetchQuote({ district: district || null, delivery, payment: payment ?? null }, ctrl.signal).then((q) => {
      if (ctrl.signal.aborted) return; // a newer check is on its way
      clearTimeout(mark);
      if (q) setQuote(q);
      setStale(false);
    });
    return () => {
      ctrl.abort();
      clearTimeout(mark);
    };
  }, [ready, district, delivery, payment, version]);

  const { cart, totals } = quote;
  const usable = quote.payments.filter((p) => p.available);
  const paymentReady = !!payment && usable.some((p) => p.method === payment);

  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<string | null>(null);
  const [tsKey, setTsKey] = useState(0); // remounting the widget gets a fresh single-use token
  // Pressing twice, or retrying after a lost connection, is the same order …
  const [attempt, setAttempt] = useState<string | null>(null);
  // … but leaving the page ends the attempt: Next keeps this form alive in the background,
  // and the next purchase must not be taken for a repeat of this one.
  useEffect(
    () => () => {
      setAttempt(null);
      setFailure(null);
    },
    [],
  );

  function choose(a: SavedAddress | null) {
    setAddressId(a?.id ?? "new");
    for (const k of ADDRESS_KEYS)
      setValue(k, a ? a[k] : k in (customer ?? {}) ? String(customer![k as "firstName"]) : "", { shouldValidate: !!a });
    setValue("delivery", "standard");
    setProvince(a ? (provinceOf(a.district) ?? "") : "");
    setOtherTown(!!a && !townsOf(a.district).includes(a.city));
  }

  function submit(data: CheckoutData) {
    if (!totals || !paymentReady) return setFailure("Please choose how you’d like to pay.");
    const checkoutKey = attempt ?? crypto.randomUUID();
    setAttempt(checkoutKey);
    const input = { ...data, expectedTotalCents: totals.totalCents, checkoutKey };
    setFailure(null);
    startTransition(async () => {
      try {
        await cartSettled(); // e.g. a gift message typed just before pressing the button
        const r = await placeOrderAction(input);
        setFailure(r.error);
        for (const [field, message] of Object.entries(r.fields ?? {}))
          setError(field as FieldPath<CheckoutInput>, { type: "server", message }, { shouldFocus: true });
        if (r.quote) {
          setQuote(r.quote);
          receiveCart(r.quote.cart);
        }
      } catch (err) {
        unstable_rethrow(err); // success: the server is sending us to the order page
        setFailure("We couldn’t reach the shop. Please try again — you won’t be charged or ordered for twice.");
      }
      setTsKey((k) => k + 1);
    });
  }

  if (!cart.lines.length && view.lines.length) {
    return (
      <p className="py-20 text-center text-sm text-taupe-strong" role="status">
        Preparing your checkout…
      </p>
    );
  }
  if (!cart.lines.length) {
    return (
      <div className="flex flex-col items-center gap-5 border-y border-line py-20 text-center">
        <p className="font-serif text-3xl font-light">Your bag is empty</p>
        <Button asChild>
          <Link href="/best-sellers">Shop best sellers</Link>
        </Button>
      </div>
    );
  }

  const towns = townsOf(district);
  const summary = (
    <>
      <ul className="divide-y divide-line">
        {cart.lines.map((l) => (
          <li key={l.variantId} className="flex gap-4 py-4 first:pt-0">
            <LineThumb line={l} className="h-20 w-16" />
            <div className="min-w-0 flex-1 text-sm">
              <p className="leading-snug">{l.title}</p>
              <p className="mt-0.5 text-xs text-taupe-strong">
                {[l.variant, `Qty ${l.qty}`].filter(Boolean).join(" · ")}
              </p>
              {l.preOrderEtaDays && (
                <p className="mt-0.5 text-xs text-preorder">Pre-order · about {l.preOrderEtaDays} working days</p>
              )}
              {l.issue && <p className="mt-0.5 text-xs text-danger">Not available — left out of your order</p>}
            </div>
            {!l.issue && <span className="text-sm">{formatCents(l.lineTotalCents)}</span>}
          </li>
        ))}
      </ul>
      <Link href="/cart" className="mt-2 inline-block text-xs text-taupe-strong underline underline-offset-4">
        Edit bag
      </Link>
    </>
  );

  return (
    <form noValidate onSubmit={handleSubmit(submit)} className="grid gap-12 lg:grid-cols-[1fr_25rem] lg:gap-16">
      <div className="min-w-0 space-y-12">
        {/* Small screens: what's being bought, one tap away */}
        <details className="group border-y border-line lg:hidden">
          <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 text-sm">
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
            Order summary ({cart.count})
            <span className="ml-auto font-medium">
              {formatCents(totals?.totalCents ?? cart.subtotalCents - cart.discountCents)}
            </span>
          </summary>
          <div className="pb-5">{summary}</div>
        </details>

        <Step
          n={1}
          title="Contact"
          aside={
            customer ? null : (
              <Link href="/account/login?next=/checkout" className="link-lux text-taupe-strong">
                Have an account? Sign in
              </Link>
            )
          }
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              inputMode="email"
              hint="For your order confirmation."
              error={e.email?.message}
              {...register("email")}
            />
            <TextField
              label="Mobile number"
              type="tel"
              autoComplete="tel-national"
              inputMode="tel"
              placeholder="07X XXX XXXX"
              hint="The courier calls this number."
              error={e.phone?.message}
              {...register("phone")}
            />
          </div>
        </Step>

        <Step n={2} title="Delivery address">
          {!!customer?.addresses.length && (
            <fieldset className="mb-6 grid gap-3 sm:grid-cols-2">
              <legend className="sr-only">Saved addresses</legend>
              {customer.addresses.map((a) => (
                <ChoiceCard
                  key={a.id}
                  name="saved-address"
                  checked={addressId === a.id}
                  onChange={() => choose(a)}
                  title={`${a.firstName} ${a.lastName}`}
                  note={`${a.line1}, ${a.city}, ${a.district}`}
                />
              ))}
              <ChoiceCard
                name="saved-address"
                checked={addressId === "new"}
                onChange={() => choose(null)}
                title="A new address"
              />
            </fieldset>
          )}
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              label="First name"
              autoComplete="given-name"
              error={e.firstName?.message}
              {...register("firstName")}
            />
            <TextField
              label="Last name"
              autoComplete="family-name"
              error={e.lastName?.message}
              {...register("lastName")}
            />
            <TextField
              className="sm:col-span-2"
              label="Street address"
              autoComplete="address-line1"
              placeholder="House number and street"
              error={e.line1?.message}
              {...register("line1")}
            />
            <TextField
              className="sm:col-span-2"
              label="Apartment, floor, company (optional)"
              autoComplete="address-line2"
              error={e.line2?.message}
              {...register("line2")}
            />
            <SelectField
              label="Province"
              value={province}
              onChange={(ev) => {
                setProvince(ev.target.value);
                setValue("district", "");
                setValue("city", "");
                setOtherTown(false);
              }}
            >
              <option value="">Choose a province</option>
              {PROVINCE_NAMES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </SelectField>
            <SelectField
              label="District"
              disabled={!province}
              error={e.district?.message}
              {...register("district", {
                onChange: () => {
                  setValue("city", "");
                  setValue("delivery", "standard"); // express isn't offered everywhere
                  setOtherTown(false);
                },
              })}
            >
              <option value="">{province ? "Choose a district" : "Choose a province first"}</option>
              {Object.keys(PROVINCES[province] ?? {}).map((d) => (
                <option key={d}>{d}</option>
              ))}
            </SelectField>
            <SelectField
              label="Town or city"
              disabled={!district}
              error={otherTown ? undefined : e.city?.message}
              value={otherTown ? OTHER : city}
              onChange={(ev) => {
                const other = ev.target.value === OTHER;
                setOtherTown(other);
                setValue("city", other ? "" : ev.target.value, { shouldValidate: !other });
              }}
            >
              <option value="">{district ? "Choose a town" : "Choose a district first"}</option>
              {towns.map((t) => (
                <option key={t}>{t}</option>
              ))}
              <option value={OTHER}>My town isn’t listed</option>
            </SelectField>
            {otherTown && <TextField label="Your town" error={e.city?.message} {...register("city")} />}
            <TextField
              label="Postal code (optional)"
              autoComplete="postal-code"
              inputMode="numeric"
              maxLength={5}
              error={e.postalCode?.message}
              {...register("postalCode")}
            />
            <TextField
              className={otherTown ? undefined : "sm:col-span-2"}
              label="Landmark (optional)"
              placeholder="e.g. opposite the temple"
              error={e.landmark?.message}
              {...register("landmark")}
            />
          </div>
          {customer && addressId === "new" && customer.addresses.length < 10 && (
            <div className="mt-5">
              <CheckboxField label="Save this address for next time" {...register("saveAddress")} />
            </div>
          )}
        </Step>

        <Step n={3} title="Delivery method">
          {!district ? (
            <p className="text-sm text-taupe-strong">Choose your district above to see delivery options and prices.</p>
          ) : quote.delivery.length ? (
            <fieldset className="space-y-3">
              <legend className="sr-only">Delivery method</legend>
              {quote.delivery.map((d) => (
                <ChoiceCard
                  key={d.method}
                  value={d.method}
                  title={d.method === "express" ? "Express delivery" : "Standard delivery"}
                  note={`Pronto Lanka · ${d.eta}`}
                  aside={d.costCents ? formatCents(d.costCents) : "Free"}
                  {...register("delivery")}
                />
              ))}
              {cart.lines.some((l) => l.preOrderEtaDays && !l.issue) && (
                <p className="text-xs text-preorder">
                  Your bag has a pre-order item. Delivery time starts once it reaches us.
                </p>
              )}
            </fieldset>
          ) : (
            <p className="text-sm text-taupe-strong">
              {stale ? "Checking delivery options…" : "We can’t deliver to this district at the moment."}
            </p>
          )}
          <div className="mt-6">
            <GiftWrap />
          </div>
        </Step>

        <Step n={4} title="Payment">
          {quote.payments.length ? (
            <fieldset className="space-y-3">
              <legend className="sr-only">Payment method</legend>
              {quote.payments.map((p) => (
                <ChoiceCard
                  key={p.method}
                  value={p.method}
                  title={p.label}
                  note={p.note}
                  {...register("payment")}
                  disabled={!p.available}
                />
              ))}
            </fieldset>
          ) : null}
          {!usable.length && (
            <div className="mt-4">
              <FormAlert tone="info">
                We can’t take payment on the website for this order yet. Please message us on WhatsApp at 077 757 7576
                to order.
              </FormAlert>
            </div>
          )}
          {e.payment && <p className="mt-2 text-xs text-danger">{e.payment.message}</p>}
        </Step>

        <Step n={5} title="Anything we should know?">
          <label htmlFor="note" className="sr-only">
            Order note
          </label>
          <textarea
            id="note"
            rows={3}
            maxLength={500}
            placeholder="Optional — for example, “please call before delivery”"
            className={`${inputClass} h-auto py-3`}
            {...register("note")}
          />
        </Step>
      </div>

      <aside
        aria-labelledby="review"
        className="h-fit bg-ivory p-6 sm:p-8 lg:sticky lg:top-[calc(var(--header-total)+1.5rem)]"
      >
        <h2 id="review" className="font-serif text-2xl font-light">
          Review &amp; place order
        </h2>
        <div className="mt-6 space-y-6">
          <div className="hidden max-h-72 overflow-y-auto lg:block">{summary}</div>
          <CartNotices />
          {ready && <CouponForm />}
          <div className={stale ? "opacity-50 transition-opacity" : "transition-opacity"} aria-busy={stale}>
            <SummaryRows cart={cart} totals={totals} express={delivery === "express"} />
          </div>
          <CheckboxField
            label={
              <>
                I agree to the{" "}
                <Link href="/terms" target="_blank" className="underline underline-offset-4">
                  Terms
                </Link>{" "}
                and{" "}
                <Link href="/privacy" target="_blank" className="underline underline-offset-4">
                  Privacy Policy
                </Link>
                .
              </>
            }
            error={e.acceptTerms?.message}
            {...register("acceptTerms")}
          />
          <Turnstile key={tsKey} action="checkout" onToken={(t) => setValue("turnstileToken", t)} />
          {failure && <FormAlert tone="error">{failure}</FormAlert>}
          <SubmitButton pending={pending || stale}>
            {pending
              ? "Placing your order…"
              : totals && paymentReady
                ? `Place order · ${formatCents(totals.totalCents)}`
                : "Place order"}
          </SubmitButton>
          <p className="flex gap-2 text-xs leading-relaxed text-taupe-strong">
            <ShieldCheck className="mt-px size-4 shrink-0 stroke-[1.4]" aria-hidden="true" />
            Prices and stock are checked again when you place your order.
          </p>
        </div>
      </aside>
    </form>
  );
}
