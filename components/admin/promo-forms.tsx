"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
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
import type { ScopeInput } from "@/lib/admin/promo-schemas";
import type { MediaAsset } from "@/lib/media/url";

export type Option = { id: string; label: string };
export type ScopeOptions = { brands: Option[]; categories: Option[]; products: Option[] };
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

/** One product or category, with a filter box when the list is long. */
function TargetPicker({
  label,
  options,
  value,
  onChange,
  error,
}: {
  label: string;
  options: Option[];
  value: string;
  onChange: (v: string) => void;
  error?: string;
}) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = t ? options.filter((o) => o.label.toLowerCase().includes(t)) : options;
    const top = list.slice(0, 200);
    const current = options.find((o) => o.id === value);
    return current && !top.includes(current) ? [current, ...top] : top;
  }, [options, q, value]);
  return (
    <div className="space-y-2">
      {options.length > 12 && (
        <input
          className={control}
          placeholder="Filter…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label={`Filter ${label}`}
        />
      )}
      <Select label={label} value={value} error={error} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose…</option>
        {shown.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </Select>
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
  active: boolean;
  startsAt: string;
  endsAt: string;
  combinable: boolean;
  scope: Scope;
  discountType: "percent" | "fixed";
  discountValue: string;
  discountMax: string;
  minOrder: string;
  banner: {
    title: string;
    buttonLabel: string;
    linkType: "shop" | "category" | "product";
    linkId: string;
    image: MediaAsset | null;
  };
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
  const b = v.banner;
  const setBanner = (patch: Partial<PromotionValue["banner"]>) => set("banner", { ...b, ...patch });
  return (
    <div className="space-y-6">
      <Notice result={save.result ?? del.result} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Panel title="Offer">
            <Input
              label="Name"
              value={v.name}
              error={f("name")}
              onChange={(e) => set("name", e.target.value)}
              hint="Shown to shoppers in the bag, e.g. “Festive Fragrance Sale”."
            />
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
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
                label="Minimum order (Rs., optional)"
                inputMode="decimal"
                value={v.minOrder}
                error={f("minOrder")}
                onChange={(e) => set("minOrder", e.target.value)}
                hint="The discount applies once the bag reaches this. Blank = any amount."
              />
              <Input
                label="Most off per order (Rs., optional)"
                inputMode="decimal"
                value={v.discountMax}
                error={f("discountMax")}
                onChange={(e) => set("discountMax", e.target.value)}
                hint="Blank = no limit."
              />
            </div>
          </Panel>

          <Panel title="Products">
            <ScopeEditor value={v.scope} onChange={(s) => set("scope", s)} options={options} />
          </Panel>

          <Panel
            title="Home page banner"
            description="Shown in the home page flash sale while the offer runs, when it has an end date. Several at once take turns in a slider, in the Offers list order."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Title (optional)"
                value={b.title}
                onChange={(e) => setBanner({ title: e.target.value })}
                hint="Put a word in *asterisks* for the gold italic. Empty = the offer name."
                className="sm:col-span-2"
              />
              <Input
                label="Button text"
                value={b.buttonLabel}
                placeholder="Shop the sale"
                onChange={(e) => setBanner({ buttonLabel: e.target.value })}
              />
              <Select
                label="Button opens"
                value={b.linkType}
                onChange={(e) =>
                  setBanner({ linkType: e.target.value as PromotionValue["banner"]["linkType"], linkId: "" })
                }
              >
                <option value="shop">The shop (all products)</option>
                <option value="category">A category</option>
                <option value="product">A product</option>
              </Select>
              {b.linkType !== "shop" && (
                <div className="sm:col-span-2">
                  <TargetPicker
                    key={b.linkType}
                    label={b.linkType === "product" ? "Product" : "Category"}
                    options={b.linkType === "product" ? options.products : options.categories}
                    value={b.linkId}
                    error={f("banner.linkId")}
                    onChange={(linkId) => setBanner({ linkId })}
                  />
                </div>
              )}
            </div>
            <div className="mt-4">
              <ImageField
                label="Banner image — 4:3, e.g. 1600 × 1200 px"
                slot="flash-sale"
                value={b.image}
                onChange={(image) => setBanner({ image })}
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
                label="Ends (optional)"
                type="datetime-local"
                value={v.endsAt}
                error={f("endsAt")}
                onChange={(e) => set("endsAt", e.target.value)}
                hint="With an end date, a countdown shows on the home page and product pages."
              />
            </div>
          </Panel>
          <Panel title="Discount codes">
            <Check
              label="Can be used with discount codes"
              checked={v.combinable}
              onChange={(e) => set("combinable", e.target.checked)}
            />
            <p className="mt-2 text-xs text-taupe-strong">
              Each item gets only one offer: the highest one in the Offers list that covers it. Move offers up or down
              there to change which wins.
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
