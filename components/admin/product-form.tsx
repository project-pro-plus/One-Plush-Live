"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from "lucide-react";
import {
  Btn,
  Check,
  ConfirmBtn,
  Input,
  Notice,
  Select,
  TextArea,
  lines,
  useAdminAction,
} from "@/components/admin/form";
import { ImageField } from "@/components/admin/image-field";
import { ImageUploader } from "@/components/admin/image-uploader";
import { RichText } from "@/components/admin/rich-text";
import { SeoFields } from "@/components/admin/seo-fields";
import { Panel } from "@/components/admin/ui";
import { control } from "@/components/admin/ui-classes";
import { deleteProductAction, duplicateProductAction, saveProductAction } from "@/lib/actions/admin/products";
import { slugify } from "@/lib/admin/fields";
import { emptyVariant, type AttrKey, type ProductForm, type VariantForm } from "@/components/admin/product-form-model";

const ATTRS: { key: AttrKey; attr: string; label: string }[] = [
  { key: "skinTypes", attr: "skin-type", label: "Skin type" },
  { key: "concerns", attr: "concern", label: "Concerns" },
  { key: "finish", attr: "finish", label: "Finish" },
  { key: "preferences", attr: "preference", label: "Preferences" },
];

export function ProductEditor({
  id,
  initial,
  brands,
  categories,
  attributes,
  preOrderDefault,
}: {
  id: string | null;
  initial: ProductForm;
  brands: { id: string; name: string }[];
  categories: { id: string; label: string }[];
  attributes: Record<string, { value: string; label: string }[]>;
  preOrderDefault: number;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(!!id);
  const save = useAdminAction((x: unknown) => saveProductAction(id, x));
  const dup = useAdminAction((x: string) => duplicateProductAction(x), { refresh: false });
  const del = useAdminAction((x: string) => deleteProductAction(x), { refresh: false });
  const f = save.fieldError;
  const set = <K extends keyof ProductForm>(k: K, val: ProductForm[K]) => setV((p) => ({ ...p, [k]: val }));
  const setVariant = (i: number, patch: Partial<VariantForm>) =>
    setV((p) => ({
      ...p,
      variants: p.variants.map((x, j) =>
        j === i ? { ...x, ...patch } : patch.isDefault ? { ...x, isDefault: false } : x,
      ),
    }));
  const moveVariant = (i: number, d: -1 | 1) =>
    setV((p) => {
      const list = [...p.variants];
      const j = i + d;
      if (j < 0 || j >= list.length) return p;
      [list[i], list[j]] = [list[j], list[i]];
      return { ...p, variants: list };
    });

  const submit = () =>
    save.run(
      {
        ...v,
        tags: v.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        benefits: lines(v.benefits),
        variants: v.variants.map(({ reserved, ...x }) => (void reserved, x)),
      },
      (r) => r.ok && !id && r.data && router.replace(`/admin/products/${r.data.id}`),
    );

  return (
    <div className="space-y-6">
      <Notice result={save.result ?? dup.result ?? del.result} />
      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          <Panel title="Product">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                className="sm:col-span-2"
                label="Name"
                value={v.title}
                error={f("title")}
                onChange={(e) =>
                  setV((p) => ({ ...p, title: e.target.value, slug: slugTouched ? p.slug : slugify(e.target.value) }))
                }
              />
              <Input
                label="Web address"
                hint={`/p/${v.slug || "…"}`}
                value={v.slug}
                error={f("slug")}
                onChange={(e) => (setSlugTouched(true), set("slug", e.target.value))}
              />
              <Select label="Brand" value={v.brand} error={f("brand")} onChange={(e) => set("brand", e.target.value)}>
                <option value="">Choose…</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </div>
            <fieldset className="mt-4">
              <legend className="mb-1.5 text-[0.66rem] font-medium tracking-[0.12em] uppercase">
                Categories{" "}
                <span className="font-normal tracking-normal text-taupe-strong normal-case">
                  (the first one ticked is the main one)
                </span>
              </legend>
              <div className="grid max-h-56 gap-1 overflow-y-auto border border-line bg-white p-3 sm:grid-cols-2">
                {categories.map((c) => (
                  <Check
                    key={c.id}
                    label={c.label}
                    checked={v.categories.includes(c.id)}
                    onChange={(e) =>
                      set(
                        "categories",
                        e.target.checked ? [...v.categories, c.id] : v.categories.filter((x) => x !== c.id),
                      )
                    }
                  />
                ))}
              </div>
              {f("categories") && <p className="mt-1 text-xs text-danger">{f("categories")}</p>}
            </fieldset>
            <TextArea
              className="mt-4"
              label="Short description"
              hint={`${v.shortDescription.length}/300 · Shown near the price.`}
              rows={2}
              maxLength={300}
              value={v.shortDescription}
              onChange={(e) => set("shortDescription", e.target.value)}
            />
            <div className="mt-4 space-y-4">
              <RichText
                label="Details"
                value={v.description}
                onChange={(h) => set("description", h)}
                minHeight="12rem"
              />
              <RichText label="How to use" value={v.howToUse} onChange={(h) => set("howToUse", h)} minHeight="6rem" />
              <TextArea
                label="Ingredients"
                rows={4}
                value={v.ingredients}
                onChange={(e) => set("ingredients", e.target.value)}
              />
              <TextArea
                label="Key benefits (one per line)"
                rows={4}
                value={v.benefits}
                error={f("benefits")}
                onChange={(e) => set("benefits", e.target.value)}
              />
              <Input
                label="Search tags"
                hint="Comma separated, e.g. k-beauty, hydrating"
                value={v.tags}
                onChange={(e) => set("tags", e.target.value)}
              />
            </div>
          </Panel>

          <Panel title="Photos">
            <ImageUploader slot="product" value={v.images} onChange={(x) => set("images", x)} maxFiles={12} />
            <Input
              className="mt-4"
              label="Video (optional)"
              hint="An .mp4 or .webm on media.oneplush.lk"
              value={v.videoUrl}
              onChange={(e) => set("videoUrl", e.target.value)}
            />
          </Panel>

          <Panel
            title={`Variants (${v.variants.length})`}
            aside={
              <Btn variant="outline" onClick={() => set("variants", [...v.variants, emptyVariant()])}>
                <Plus className="size-3.5" /> Add variant
              </Btn>
            }
          >
            {f("variants") && <p className="mb-3 text-sm text-danger">{f("variants")}</p>}
            <div className="space-y-4">
              {v.variants.map((x, i) => {
                const e = (k: string) => f(`variants.${i}.${k}`);
                return (
                  <fieldset key={x.id ?? `new-${i}`} className="border border-line p-4">
                    <legend className="flex items-center gap-2 px-1 text-sm font-medium">
                      {x.name || [x.shadeName, x.size].filter(Boolean).join(" · ") || x.sku || `Variant ${i + 1}`}
                      {x.reserved > 0 && (
                        <span className="text-xs font-normal text-preorder">{x.reserved} held by unpaid orders</span>
                      )}
                    </legend>
                    <div className="grid gap-3 sm:grid-cols-4">
                      <Input
                        label="SKU"
                        value={x.sku}
                        error={e("sku")}
                        onChange={(ev) => setVariant(i, { sku: ev.target.value.toUpperCase() })}
                      />
                      <Input
                        label="Barcode"
                        value={x.barcode}
                        onChange={(ev) => setVariant(i, { barcode: ev.target.value })}
                      />
                      <Input
                        label="Price (Rs.)"
                        inputMode="decimal"
                        value={x.price}
                        error={e("price")}
                        onChange={(ev) => setVariant(i, { price: ev.target.value })}
                      />
                      <Input
                        label="Was (Rs.)"
                        hint="Shows a sale price"
                        inputMode="decimal"
                        value={x.compareAt}
                        error={e("compareAt")}
                        onChange={(ev) => setVariant(i, { compareAt: ev.target.value })}
                      />
                      <Input
                        label="Shade"
                        value={x.shadeName}
                        onChange={(ev) => setVariant(i, { shadeName: ev.target.value })}
                      />
                      <div>
                        <label
                          className="mb-1.5 block text-[0.66rem] font-medium tracking-[0.12em] uppercase"
                          htmlFor={`hex-${i}`}
                        >
                          Shade colour
                        </label>
                        <div className="flex gap-2">
                          <input
                            aria-label="Pick shade colour"
                            type="color"
                            value={x.shadeHex || "#c9a96e"}
                            onChange={(ev) => setVariant(i, { shadeHex: ev.target.value })}
                            className="h-10 w-11 shrink-0 border border-line bg-white"
                          />
                          <input
                            id={`hex-${i}`}
                            className={control}
                            placeholder="#b4545a"
                            value={x.shadeHex}
                            aria-invalid={!!e("shadeHex") || undefined}
                            onChange={(ev) => setVariant(i, { shadeHex: ev.target.value })}
                          />
                        </div>
                      </div>
                      <Input
                        label="Shade family"
                        placeholder="Pink, Nude…"
                        value={x.shadeFamily}
                        onChange={(ev) => setVariant(i, { shadeFamily: ev.target.value })}
                      />
                      <Input
                        label="Size"
                        placeholder="50 ml"
                        value={x.size}
                        onChange={(ev) => setVariant(i, { size: ev.target.value })}
                      />
                      <Input
                        label="In stock"
                        type="number"
                        min={0}
                        value={x.stock}
                        error={e("stock")}
                        hint={x.id ? "A change is logged as a stock count" : undefined}
                        onChange={(ev) => setVariant(i, { stock: ev.target.value })}
                      />
                      <Input
                        label="Low-stock alert at"
                        type="number"
                        min={0}
                        value={x.lowStockThreshold}
                        onChange={(ev) => setVariant(i, { lowStockThreshold: ev.target.value })}
                      />
                      <Input
                        label="Weight (g)"
                        type="number"
                        min={0}
                        value={x.weightGrams}
                        onChange={(ev) => setVariant(i, { weightGrams: ev.target.value })}
                      />
                      <Input
                        label="Cost (Rs.)"
                        hint="Private: for profit reports"
                        inputMode="decimal"
                        value={x.cost}
                        onChange={(ev) => setVariant(i, { cost: ev.target.value })}
                      />
                      <Input
                        className="sm:col-span-2"
                        label="Variant name (optional)"
                        placeholder="Berry · 20 g"
                        value={x.name}
                        onChange={(ev) => setVariant(i, { name: ev.target.value })}
                      />
                    </div>
                    <details className="mt-3">
                      <summary className="cursor-pointer text-xs text-taupe-strong">Variant photo (optional)</summary>
                      <div className="mt-3">
                        <ImageField
                          label="Photo for this shade or size"
                          slot="product"
                          value={x.image}
                          onChange={(img) => setVariant(i, { image: img })}
                        />
                      </div>
                    </details>
                    <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
                      <Check
                        label="On sale"
                        checked={x.active}
                        onChange={(ev) => setVariant(i, { active: ev.target.checked })}
                      />
                      <label className="flex items-center gap-2.5 text-sm">
                        <input
                          type="radio"
                          name="default-variant"
                          className="size-4 accent-ink"
                          checked={x.isDefault}
                          onChange={() => setVariant(i, { isDefault: true })}
                        />
                        Shown first
                      </label>
                      <span className="ml-auto flex gap-1">
                        <Btn variant="ghost" aria-label="Move up" onClick={() => moveVariant(i, -1)}>
                          <ArrowUp className="size-4" />
                        </Btn>
                        <Btn variant="ghost" aria-label="Move down" onClick={() => moveVariant(i, 1)}>
                          <ArrowDown className="size-4" />
                        </Btn>
                        <Btn
                          variant="ghost"
                          aria-label="Copy variant"
                          onClick={() =>
                            set("variants", [
                              ...v.variants.slice(0, i + 1),
                              { ...x, id: null, sku: "", stock: "0", reserved: 0, isDefault: false },
                              ...v.variants.slice(i + 1),
                            ])
                          }
                        >
                          <Copy className="size-4" />
                        </Btn>
                        <Btn
                          variant="ghost"
                          aria-label="Remove variant"
                          disabled={v.variants.length < 2 || x.reserved > 0}
                          onClick={() =>
                            set(
                              "variants",
                              v.variants.filter((_, j) => j !== i),
                            )
                          }
                        >
                          <Trash2 className="size-4" />
                        </Btn>
                      </span>
                    </div>
                  </fieldset>
                );
              })}
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Status">
            <div className="space-y-4">
              <Select
                label="Status"
                value={v.status}
                onChange={(e) => set("status", e.target.value as ProductForm["status"])}
              >
                <option value="draft">Draft (hidden)</option>
                <option value="active">Active (in the store)</option>
                <option value="archived">Archived</option>
              </Select>
              <Select
                label="Availability"
                value={v.availability}
                onChange={(e) => set("availability", e.target.value as ProductForm["availability"])}
              >
                <option value="ready">Ready to dispatch</option>
                <option value="preorder">Pre-order</option>
              </Select>
              {v.availability === "preorder" && (
                <Input
                  label="Pre-order: working days"
                  type="number"
                  min={1}
                  max={120}
                  placeholder={String(preOrderDefault)}
                  hint={`Empty = the store default (${preOrderDefault})`}
                  value={v.preOrderEtaDays}
                  error={f("preOrderEtaDays")}
                  onChange={(e) => set("preOrderEtaDays", e.target.value)}
                />
              )}
              <div className="space-y-2 pt-1">
                <Check
                  label="Featured"
                  checked={v.flags.featured}
                  onChange={(e) => set("flags", { ...v.flags, featured: e.target.checked })}
                />
                <Check
                  label="Best seller"
                  checked={v.flags.bestSeller}
                  onChange={(e) => set("flags", { ...v.flags, bestSeller: e.target.checked })}
                />
                <Check
                  label="New arrival"
                  checked={v.flags.newArrival}
                  onChange={(e) => set("flags", { ...v.flags, newArrival: e.target.checked })}
                />
              </div>
            </div>
          </Panel>
          <Panel title="Filters">
            <div className="space-y-4">
              {ATTRS.map(({ key, attr, label }) => (
                <fieldset key={key}>
                  <legend className="mb-1.5 text-[0.66rem] font-medium tracking-[0.12em] uppercase">{label}</legend>
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                    {(attributes[attr] ?? []).map((o) => (
                      <Check
                        key={o.value}
                        label={o.label}
                        checked={v.attributes[key].includes(o.value)}
                        onChange={(e) =>
                          set("attributes", {
                            ...v.attributes,
                            [key]: e.target.checked
                              ? [...v.attributes[key], o.value]
                              : v.attributes[key].filter((x) => x !== o.value),
                          })
                        }
                      />
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          </Panel>
          <Panel title="Search engines">
            <SeoFields value={v.seo} onChange={(x) => set("seo", x)} />
          </Panel>
        </div>
      </div>

      <div className="sticky bottom-0 z-10 -mx-5 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-cream/95 px-5 py-3 backdrop-blur sm:-mx-8 sm:px-8">
        <div className="flex gap-2">
          {id && (
            <>
              <ConfirmBtn
                variant="danger"
                pending={del.pending}
                question="Delete this product? If it was ever ordered it is archived instead."
                onConfirm={() => del.run(id, (r) => r.ok && router.replace("/admin/products"))}
              >
                Delete
              </ConfirmBtn>
              <Btn
                variant="outline"
                pending={dup.pending}
                onClick={() => dup.run(id, (r) => r.ok && r.data && router.push(`/admin/products/${r.data.id}`))}
              >
                Duplicate
              </Btn>
              {v.status === "active" && (
                <a
                  href={`/p/${initial.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center px-3 text-xs tracking-[0.12em] uppercase underline-offset-4 hover:underline"
                >
                  View in store
                </a>
              )}
            </>
          )}
        </div>
        <Btn pending={save.pending} onClick={submit}>
          Save product
        </Btn>
      </div>
    </div>
  );
}
