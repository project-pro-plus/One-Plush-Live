"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Btn, Check, ConfirmBtn, Input, Notice, Select, useAdminAction } from "@/components/admin/form";
import { ImageField } from "@/components/admin/image-field";
import { Panel } from "@/components/admin/ui";
import { control } from "@/components/admin/ui-classes";
import {
  deleteCouponAction,
  deletePromotionAction,
  saveCouponAction,
  savePromotionAction,
} from "@/lib/actions/admin/promotions";
import { PROMO_KINDS, type ScopeInput } from "@/lib/admin/promo-schemas";
import type { MediaAsset } from "@/lib/media/url";

export type Option = { id: string; label: string };
export type ScopeOptions = { brands: Option[]; categories: Option[]; products: Option[]; giftVariants: Option[] };
type Scope = Required<{ [K in keyof ScopeInput]: NonNullable<ScopeInput[K]> }>;

/** Converts a datetime typed in Sri Lanka time to an ISO string. */
const iso = (local: string) => (local ? new Date(`${local}:00+05:30`).toISOString() : "");

function Picker({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Option[];
  value: string[];
  onChange: (v: string[]) => void;
}) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = t ? options.filter((o) => o.label.toLowerCase().includes(t)) : options;
    return list.slice(0, 60);
  }, [options, q]);
  const names = new Map(options.map((o) => [o.id, o.label]));
  return (
    <fieldset className="space-y-2">
      <legend className="text-[0.66rem] font-medium tracking-[0.12em] text-taupe-strong uppercase">{label}</legend>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((id) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => onChange(value.filter((x) => x !== id))}
                className="border border-ink px-2 py-1 text-xs hover:bg-ink hover:text-cream"
              >
                {names.get(id) ?? "Removed item"} ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {options.length > 8 && (
        <input
          className={control}
          placeholder="Filter…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label={`Filter ${label}`}
        />
      )}
      <div className="max-h-44 overflow-auto border border-line p-2">
        {shown.map((o) => (
          <Check
            key={o.id}
            label={o.label}
            checked={value.includes(o.id)}
            onChange={(e) => onChange(e.target.checked ? [...value, o.id] : value.filter((x) => x !== o.id))}
            className="py-0.5"
          />
        ))}
        {!shown.length && <p className="text-xs text-taupe-strong">Nothing matches.</p>}
      </div>
    </fieldset>
  );
}

export function ScopeEditor({
  value,
  onChange,
  options,
  saleItemsOption = true,
}: {
  value: Scope;
  onChange: (v: Scope) => void;
  options: ScopeOptions;
  saleItemsOption?: boolean;
}) {
  const set = <K extends keyof Scope>(k: K, v: Scope[K]) => onChange({ ...value, [k]: v });
  return (
    <div className="space-y-4">
      <Select
        label="Applies to"
        value={value.allProducts ? "all" : "some"}
        onChange={(e) => set("allProducts", e.target.value === "all")}
      >
        <option value="all">Everything in the shop</option>
        <option value="some">Only the brands, categories or products below</option>
      </Select>
      {!value.allProducts && (
        <div className="grid gap-4 md:grid-cols-3">
          <Picker label="Brands" options={options.brands} value={value.brands} onChange={(v) => set("brands", v)} />
          <Picker
            label="Categories"
            options={options.categories}
            value={value.categories}
            onChange={(v) => set("categories", v)}
          />
          <Picker
            label="Products"
            options={options.products}
            value={value.products}
            onChange={(v) => set("products", v)}
          />
        </div>
      )}
      <details className="border-t border-line pt-3">
        <summary className="cursor-pointer text-sm font-medium">Leave out…</summary>
        <div className="mt-3 grid gap-4 md:grid-cols-3">
          <Picker
            label="Brands"
            options={options.brands}
            value={value.excludeBrands}
            onChange={(v) => set("excludeBrands", v)}
          />
          <Picker
            label="Categories"
            options={options.categories}
            value={value.excludeCategories}
            onChange={(v) => set("excludeCategories", v)}
          />
          <Picker
            label="Products"
            options={options.products}
            value={value.excludeProducts}
            onChange={(v) => set("excludeProducts", v)}
          />
        </div>
        {saleItemsOption && (
          <Check
            className="mt-3"
            label="Not for items already reduced (with a “was” price)"
            checked={value.excludeSaleItems}
            onChange={(e) => set("excludeSaleItems", e.target.checked)}
          />
        )}
      </details>
    </div>
  );
}

function SaveBar({
  pending,
  onSave,
  onDelete,
  deleting,
  what,
}: {
  pending: boolean;
  onSave: () => void;
  onDelete?: () => void;
  deleting?: boolean;
  what: string;
}) {
  return (
    <div className="sticky bottom-0 z-10 -mx-5 flex items-center justify-between gap-3 border-t border-line bg-cream/95 px-5 py-3 backdrop-blur sm:-mx-8 sm:px-8">
      {onDelete ? (
        <ConfirmBtn variant="danger" pending={deleting} question={`Delete this ${what}?`} onConfirm={onDelete}>
          Delete
        </ConfirmBtn>
      ) : (
        <span />
      )}
      <Btn pending={pending} onClick={onSave}>
        Save
      </Btn>
    </div>
  );
}

export type PromotionValue = {
  name: string;
  kind: keyof typeof PROMO_KINDS;
  active: boolean;
  startsAt: string;
  endsAt: string;
  priority: string;
  combinable: boolean;
  scope: Scope;
  discountType: "percent" | "fixed";
  discountValue: string;
  discountMax: string;
  buyQty: string;
  getQty: string;
  getPercentOff: string;
  giftThreshold: string;
  giftVariantId: string;
  tiers: { min: string; percent: string }[];
  freeDeliveryMin: string;
  showCountdown: boolean;
  banner: { title: string; subtitle: string; href: string; image: MediaAsset | null };
};

export function PromotionForm({
  id,
  initial,
  options,
}: {
  id: string | null;
  initial: PromotionValue;
  options: ScopeOptions;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const save = useAdminAction((x: typeof v) =>
    savePromotionAction(id, { ...x, startsAt: iso(x.startsAt), endsAt: iso(x.endsAt) }),
  );
  const del = useAdminAction((x: string) => deletePromotionAction(x), { refresh: false });
  const f = save.fieldError;
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((p) => ({ ...p, [k]: val }));
  const money = v.kind === "sale" || v.kind === "flash_sale";
  return (
    <div className="space-y-6">
      <Notice result={save.result ?? del.result} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Panel title="Offer">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Name"
                value={v.name}
                error={f("name")}
                onChange={(e) => set("name", e.target.value)}
                className="sm:col-span-2"
                hint="Shown to shoppers in the bag, e.g. “Festive Fragrance Sale”."
              />
              <Select
                label="Type"
                value={v.kind}
                onChange={(e) => set("kind", e.target.value as PromotionValue["kind"])}
              >
                {Object.entries(PROMO_KINDS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
              <Input
                label="Priority"
                type="number"
                min={0}
                max={100}
                value={v.priority}
                onChange={(e) => set("priority", e.target.value)}
                hint="Higher goes first when offers overlap."
              />
            </div>

            {money && (
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <Select
                  label="Discount"
                  value={v.discountType}
                  onChange={(e) => set("discountType", e.target.value as "percent" | "fixed")}
                >
                  <option value="percent">Percent off</option>
                  <option value="fixed">Rupees off each item</option>
                </Select>
                <Input
                  label={v.discountType === "percent" ? "Percent" : "Rupees"}
                  inputMode="decimal"
                  value={v.discountValue}
                  error={f("discountValue")}
                  onChange={(e) => set("discountValue", e.target.value)}
                />
                <Input
                  label="Most off per order (Rs., optional)"
                  inputMode="decimal"
                  value={v.discountMax}
                  onChange={(e) => set("discountMax", e.target.value)}
                />
              </div>
            )}
            {v.kind === "buy_x_get_y" && (
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <Input
                  label="Buy"
                  type="number"
                  min={1}
                  value={v.buyQty}
                  onChange={(e) => set("buyQty", e.target.value)}
                />
                <Input
                  label="Get"
                  type="number"
                  min={1}
                  value={v.getQty}
                  onChange={(e) => set("getQty", e.target.value)}
                />
                <Input
                  label="% off what they get"
                  type="number"
                  min={1}
                  max={100}
                  value={v.getPercentOff}
                  onChange={(e) => set("getPercentOff", e.target.value)}
                  hint="100 = free"
                />
              </div>
            )}
            {v.kind === "gift_with_purchase" && (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Input
                  label="When the bag reaches (Rs.)"
                  inputMode="decimal"
                  value={v.giftThreshold}
                  onChange={(e) => set("giftThreshold", e.target.value)}
                />
                <Select
                  label="Free gift"
                  value={v.giftVariantId}
                  error={f("giftVariantId")}
                  onChange={(e) => set("giftVariantId", e.target.value)}
                >
                  <option value="">Choose…</option>
                  {options.giftVariants.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </Select>
                <p className="text-xs text-taupe-strong sm:col-span-2">
                  The gift is added only while it is in stock, and its stock goes down with each order.
                </p>
              </div>
            )}
            {v.kind === "tiered" && (
              <div className="mt-4 space-y-2">
                {v.tiers.map((t, i) => (
                  <div key={i} className="flex items-end gap-2">
                    <Input
                      label="Spend at least (Rs.)"
                      inputMode="decimal"
                      value={t.min}
                      onChange={(e) =>
                        set(
                          "tiers",
                          v.tiers.map((x, j) => (j === i ? { ...x, min: e.target.value } : x)),
                        )
                      }
                      className="flex-1"
                    />
                    <Input
                      label="Save %"
                      type="number"
                      min={1}
                      max={100}
                      value={t.percent}
                      onChange={(e) =>
                        set(
                          "tiers",
                          v.tiers.map((x, j) => (j === i ? { ...x, percent: e.target.value } : x)),
                        )
                      }
                      className="w-28"
                    />
                    <button
                      type="button"
                      aria-label="Remove tier"
                      className="mb-1 p-2 text-taupe-strong hover:text-danger"
                      onClick={() =>
                        set(
                          "tiers",
                          v.tiers.filter((_, j) => j !== i),
                        )
                      }
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
                {f("tiers") && <p className="text-xs text-danger">{f("tiers")}</p>}
                {v.tiers.length < 6 && (
                  <Btn variant="outline" onClick={() => set("tiers", [...v.tiers, { min: "", percent: "" }])}>
                    <Plus className="size-4" aria-hidden="true" /> Add tier
                  </Btn>
                )}
              </div>
            )}
            {v.kind === "free_delivery" && (
              <div className="mt-4">
                <Input
                  label="When the eligible items reach (Rs.)"
                  inputMode="decimal"
                  value={v.freeDeliveryMin}
                  onChange={(e) => set("freeDeliveryMin", e.target.value)}
                  hint="Leave blank for any amount. The store-wide free delivery threshold is in Settings."
                />
              </div>
            )}
          </Panel>

          <Panel title="Products">
            <ScopeEditor value={v.scope} onChange={(s) => set("scope", s)} options={options} />
          </Panel>

          <Panel
            title="Banner (optional)"
            description="Used for the flash-sale strip on the home page and the countdown."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Title"
                value={v.banner.title}
                onChange={(e) => set("banner", { ...v.banner, title: e.target.value })}
              />
              <Input
                label="Subtitle"
                value={v.banner.subtitle}
                onChange={(e) => set("banner", { ...v.banner, subtitle: e.target.value })}
              />
              <Input
                label="Link"
                value={v.banner.href}
                error={f("banner.href")}
                placeholder="/offers"
                onChange={(e) => set("banner", { ...v.banner, href: e.target.value })}
                className="sm:col-span-2"
              />
            </div>
            <div className="mt-4">
              <ImageField
                label="Banner image — 3:1, e.g. 2400 × 800 px"
                slot="promo-banner"
                value={v.banner.image}
                onChange={(img) => set("banner", { ...v.banner, image: img })}
              />
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="When">
            <div className="space-y-4">
              <Check label="Switched on" checked={v.active} onChange={(e) => set("active", e.target.checked)} />
              <Input
                label="Starts (Sri Lanka time)"
                type="datetime-local"
                value={v.startsAt}
                error={f("startsAt")}
                onChange={(e) => set("startsAt", e.target.value)}
              />
              <Input
                label={v.kind === "flash_sale" ? "Ends" : "Ends (optional)"}
                type="datetime-local"
                value={v.endsAt}
                error={f("endsAt")}
                onChange={(e) => set("endsAt", e.target.value)}
              />
              <Check
                label="Show a countdown (home page and product pages)"
                checked={v.showCountdown}
                onChange={(e) => set("showCountdown", e.target.checked)}
              />
            </div>
          </Panel>
          <Panel title="Combining">
            <Check
              label="Can be combined with other offers and codes"
              checked={v.combinable}
              onChange={(e) => set("combinable", e.target.checked)}
            />
            <p className="mt-2 text-xs text-taupe-strong">
              Offers are tried from the highest priority down. One that can’t be combined is used alone: no other offer
              or discount code applies with it.
            </p>
          </Panel>
        </div>
      </div>
      <SaveBar
        what="offer"
        pending={save.pending}
        deleting={del.pending}
        onSave={() => save.run(v, (r) => r.ok && !id && r.data && router.replace(`/admin/promotions/${r.data.id}`))}
        onDelete={id ? () => del.run(id, (r) => r.ok && router.push("/admin/promotions")) : undefined}
      />
    </div>
  );
}

export type CouponValue = {
  code: string;
  description: string;
  type: "percent" | "fixed" | "free_delivery";
  value: string;
  minOrder: string;
  maxDiscount: string;
  usageLimit: string;
  usageLimitPerCustomer: string;
  firstOrderOnly: boolean;
  registeredOnly: boolean;
  startsAt: string;
  endsAt: string;
  scope: Scope;
  combinable: boolean;
  active: boolean;
};

export function CouponForm({
  id,
  initial,
  options,
  used,
}: {
  id: string | null;
  initial: CouponValue;
  options: ScopeOptions;
  used: number;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const save = useAdminAction((x: typeof v) =>
    saveCouponAction(id, { ...x, startsAt: iso(x.startsAt), endsAt: iso(x.endsAt) }),
  );
  const del = useAdminAction((x: string) => deleteCouponAction(x), { refresh: false });
  const f = save.fieldError;
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((p) => ({ ...p, [k]: val }));
  return (
    <div className="space-y-6">
      <Notice result={save.result ?? del.result} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Panel title="Code" description={used ? `Used ${used} time${used === 1 ? "" : "s"}.` : undefined}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Code"
                value={v.code}
                error={f("code")}
                onChange={(e) => set("code", e.target.value.toUpperCase())}
                autoComplete="off"
              />
              <Input
                label="Description (shown in the bag)"
                value={v.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder="10% off your first order"
              />
              <Select label="Type" value={v.type} onChange={(e) => set("type", e.target.value as CouponValue["type"])}>
                <option value="percent">Percent off</option>
                <option value="fixed">Rupees off the order</option>
                <option value="free_delivery">Free delivery</option>
              </Select>
              {v.type !== "free_delivery" && (
                <Input
                  label={v.type === "percent" ? "Percent" : "Rupees"}
                  inputMode="decimal"
                  value={v.value}
                  error={f("value")}
                  onChange={(e) => set("value", e.target.value)}
                />
              )}
              <Input
                label="Minimum order (Rs.)"
                inputMode="decimal"
                value={v.minOrder}
                onChange={(e) => set("minOrder", e.target.value)}
              />
              {v.type === "percent" && (
                <Input
                  label="Most off (Rs., optional)"
                  inputMode="decimal"
                  value={v.maxDiscount}
                  onChange={(e) => set("maxDiscount", e.target.value)}
                />
              )}
            </div>
          </Panel>
          <Panel title="Products">
            <ScopeEditor value={v.scope} onChange={(s) => set("scope", s)} options={options} />
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="Rules">
            <div className="space-y-4">
              <Check label="Switched on" checked={v.active} onChange={(e) => set("active", e.target.checked)} />
              <Input
                label="Starts (optional)"
                type="datetime-local"
                value={v.startsAt}
                onChange={(e) => set("startsAt", e.target.value)}
              />
              <Input
                label="Ends (optional)"
                type="datetime-local"
                value={v.endsAt}
                error={f("endsAt")}
                onChange={(e) => set("endsAt", e.target.value)}
              />
              <Input
                label="Total uses (optional)"
                type="number"
                min={1}
                value={v.usageLimit}
                onChange={(e) => set("usageLimit", e.target.value)}
              />
              <Input
                label="Uses per customer"
                type="number"
                min={1}
                value={v.usageLimitPerCustomer}
                onChange={(e) => set("usageLimitPerCustomer", e.target.value)}
              />
              <Check
                label="First order only"
                checked={v.firstOrderOnly}
                onChange={(e) => set("firstOrderOnly", e.target.checked)}
              />
              <Check
                label="Members only (signed in)"
                checked={v.registeredOnly}
                onChange={(e) => set("registeredOnly", e.target.checked)}
              />
              <Check
                label="Can be used with automatic offers"
                checked={v.combinable}
                onChange={(e) => set("combinable", e.target.checked)}
              />
            </div>
          </Panel>
        </div>
      </div>
      <SaveBar
        what="code"
        pending={save.pending}
        deleting={del.pending}
        onSave={() =>
          save.run(v, (r) => r.ok && !id && r.data && router.replace(`/admin/promotions/codes/${r.data.id}`))
        }
        onDelete={id ? () => del.run(id, (r) => r.ok && router.push("/admin/promotions/codes")) : undefined}
      />
    </div>
  );
}
