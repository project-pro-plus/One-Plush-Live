"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { cn } from "cn";
import { Btn, Check, Input, Notice, Select, TextArea, useAdminAction } from "@/components/admin/form";
import { Panel } from "@/components/admin/ui";
import { control } from "@/components/admin/ui-classes";
import { createManualOrderAction, searchVariantsAction, type VariantHit } from "@/lib/actions/admin/orders";
import { DISTRICT_NAMES } from "@/lib/config/geo";
import { formatCents } from "@/lib/format";

type Line = VariantHit & { qty: number };

export function ManualOrderForm({ codEnabled, bankEnabled }: { codEnabled: boolean; bankEnabled: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<VariantHit[]>([]);
  const [lines, setLines] = useState<Line[]>([]);
  const [v, setV] = useState({
    email: "",
    firstName: "",
    lastName: "",
    phone: "",
    line1: "",
    line2: "",
    city: "",
    district: "",
    postalCode: "",
    landmark: "",
    delivery: "standard",
    deliveryFee: "",
    discount: "",
    discountLabel: "",
    payment: codEnabled ? "cod" : "bank_transfer",
    source: "whatsapp",
    note: "",
  });
  const [alreadyPaid, setAlreadyPaid] = useState(false);
  const [sendEmail, setSendEmail] = useState(true);
  const act = useAdminAction(createManualOrderAction, { refresh: false });

  // Search as staff type (after a short pause).
  useEffect(() => {
    const text = q.trim();
    const t = window.setTimeout(async () => {
      if (text.length < 2) return setHits([]);
      const r = await searchVariantsAction(text).catch(() => null);
      setHits(r?.ok ? (r.data ?? []) : []);
    }, 250);
    return () => window.clearTimeout(t);
  }, [q]);

  const f = (k: keyof typeof v) => ({
    value: v[k],
    onChange: (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value }),
    error: act.fieldError(k),
  });
  const add = (h: VariantHit) => {
    setLines((ls) =>
      ls.some((l) => l.variantId === h.variantId)
        ? ls.map((l) => (l.variantId === h.variantId ? { ...l, qty: Math.min(20, l.qty + 1) } : l))
        : [...ls, { ...h, qty: 1 }],
    );
    setQ("");
    setHits([]);
  };
  const subtotal = lines.reduce((n, l) => n + l.priceCents * l.qty, 0);
  const submit = () =>
    act.run(
      {
        ...v,
        deliveryFee: v.deliveryFee,
        discount: v.discount,
        alreadyPaid: v.payment === "bank_transfer" && alreadyPaid,
        sendEmail,
        lines: lines.map((l) => ({ variantId: l.variantId, qty: l.qty })),
      },
      (r) => r.ok && r.data && router.push(`/admin/orders/${r.data.id}`),
    );

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-6">
        <Panel title="Products" description="Prices and stock come from the shop, exactly as on the website.">
          <label className="block text-[0.66rem] font-medium tracking-[0.12em] text-taupe-strong uppercase">
            <span className="mb-1.5 block">Find a product</span>
            <input
              className={control}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Name, brand or SKU"
              autoComplete="off"
            />
          </label>
          {hits.length > 0 && (
            <ul
              className="mt-2 max-h-72 overflow-auto border border-line"
              role="listbox"
              aria-label="Matching products"
            >
              {hits.map((h) => (
                <li key={h.variantId}>
                  <button
                    type="button"
                    disabled={h.available !== null && h.available <= 0}
                    onClick={() => add(h)}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-cream disabled:opacity-40"
                  >
                    <span>
                      {h.title}
                      {h.variant && <span className="text-taupe-strong"> · {h.variant}</span>}
                      <span className="block text-xs text-taupe-strong">
                        {h.sku} ·{" "}
                        {h.available === null
                          ? "Pre-order"
                          : h.available <= 0
                            ? "Sold out"
                            : `${h.available} available`}
                      </span>
                    </span>
                    <span className="tabular-nums">{formatCents(h.priceCents)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {lines.length > 0 ? (
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {lines.map((l) => (
                <li key={l.variantId} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="min-w-0 flex-1">
                    {l.title}
                    {l.variant && <span className="text-taupe-strong"> · {l.variant}</span>}
                    <span className="block text-xs text-taupe-strong">{formatCents(l.priceCents)} each</span>
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={l.available ?? 20}
                    aria-label={`Quantity of ${l.title}`}
                    className={cn(control, "w-20")}
                    value={l.qty}
                    onChange={(e) =>
                      setLines(
                        lines.map((x) =>
                          x.variantId === l.variantId
                            ? { ...x, qty: Math.max(1, Math.min(20, Number(e.target.value) || 1)) }
                            : x,
                        ),
                      )
                    }
                  />
                  <span className="w-28 text-right tabular-nums">{formatCents(l.priceCents * l.qty)}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${l.title}`}
                    className="p-2 text-taupe-strong hover:text-danger"
                    onClick={() => setLines(lines.filter((x) => x.variantId !== l.variantId))}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-taupe-strong">No products yet.</p>
          )}
          {act.fieldError("lines") && <p className="mt-2 text-sm text-danger">{act.fieldError("lines")}</p>}
          <p className="mt-3 text-right text-sm">
            Products: <strong className="font-medium tabular-nums">{formatCents(subtotal)}</strong>
          </p>
        </Panel>

        <Panel title="Customer & address">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="First name" {...f("firstName")} />
            <Input label="Last name" {...f("lastName")} />
            <Input label="Email" type="email" {...f("email")} hint="Order updates go here." />
            <Input label="Mobile" inputMode="tel" {...f("phone")} placeholder="07X XXX XXXX" />
            <Input label="Street address" {...f("line1")} className="sm:col-span-2" />
            <Input label="Apartment, etc. (optional)" {...f("line2")} className="sm:col-span-2" />
            <Input label="Town / city" {...f("city")} />
            <Select label="District" {...f("district")}>
              <option value="">Choose…</option>
              {[...DISTRICT_NAMES].sort().map((d) => (
                <option key={d}>{d}</option>
              ))}
            </Select>
            <Input label="Postal code (optional)" {...f("postalCode")} />
            <Input label="Landmark (optional)" {...f("landmark")} />
            <TextArea label="Note (optional)" rows={2} {...f("note")} className="sm:col-span-2" />
          </div>
        </Panel>
      </div>

      <div className="space-y-6">
        <Panel title="Order">
          <div className="space-y-3">
            <Select label="Came in by" {...f("source")}>
              <option value="whatsapp">WhatsApp</option>
              <option value="phone">Phone call</option>
              <option value="manual">In person</option>
            </Select>
            <Select label="Delivery" {...f("delivery")}>
              <option value="standard">Standard</option>
              <option value="express">Express</option>
            </Select>
            <Input
              label="Delivery fee (Rs.)"
              inputMode="decimal"
              {...f("deliveryFee")}
              hint="Leave blank for the district’s normal rate."
            />
            <Input label="Discount (Rs.)" inputMode="decimal" {...f("discount")} />
            {v.discount && <Input label="Reason for the discount" {...f("discountLabel")} />}
            <Select
              label="Payment"
              {...f("payment")}
              hint={
                !codEnabled || !bankEnabled ? "Turned-off methods can still be used for orders you enter." : undefined
              }
            >
              <option value="cod">Cash on delivery</option>
              <option value="bank_transfer">Bank transfer</option>
            </Select>
            {v.payment === "bank_transfer" && (
              <Check
                label="The transfer has already arrived"
                checked={alreadyPaid}
                onChange={(e) => setAlreadyPaid(e.target.checked)}
              />
            )}
            <Check
              label="Email the customer their confirmation"
              checked={sendEmail}
              onChange={(e) => setSendEmail(e.target.checked)}
            />
            <Btn className="w-full" pending={act.pending} onClick={submit} disabled={!lines.length}>
              Create order
            </Btn>
            <Notice result={act.result} />
            <p className="text-xs text-taupe-strong">
              Cash on delivery orders take the stock now. Bank transfer orders hold it for 48 hours until the money
              arrives.
            </p>
          </div>
        </Panel>
      </div>
    </div>
  );
}
