"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from "lucide-react";
import { cn } from "cn";
import {
  Btn,
  Check,
  Input,
  Notice,
  Select,
  TextArea,
  freshAfterCreate,
  lines,
  useAdminAction,
} from "@/components/admin/form";
import { ImageField } from "@/components/admin/image-field";
import { ImageUploader } from "@/components/admin/image-uploader";
import { RichText } from "@/components/admin/rich-text";
import { SeoFields } from "@/components/admin/seo-fields";
import { Panel } from "@/components/admin/ui";
import { OptionField, type VariantType } from "@/components/admin/variant-fields";
import { VideoField } from "@/components/admin/video-field";
import {
  duplicateProductAction,
  purgeProductsAction,
  saveProductAction,
} from "@/lib/actions/admin/products";
import { confirmDialog } from "@/components/ui/confirm-dialog";
import { slugify } from "@/lib/admin/fields";
import { filterValue, type FilterAttribute } from "@/lib/catalog/filter-values";
import { COLOR_KEY } from "@/lib/catalog/variant-types";
import { emptyVariant, NEW_STOCK, type ProductForm, type VariantForm } from "@/components/admin/product-form-model";

export const ProductEditor = freshAfterCreate(function ProductEditor({
  id,
  initial,
  brands,
  categories,
  filterAttributes,
  variantTypes,
  preOrderDefault,
  onCreated,
}: {
  onCreated: () => void;
  id: string | null;
  initial: ProductForm;
  brands: { id: string; name: string }[];
  categories: { id: string; label: string }[];
  filterAttributes: FilterAttribute[];
  /** Every variant type this product can use. */
  variantTypes: VariantType[];
  preOrderDefault: number;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(!!id);
  const save = useAdminAction((x: unknown) => saveProductAction(id, x));
  const dup = useAdminAction((x: string) => duplicateProductAction(x), { refresh: false });
  const purge = useAdminAction(purgeProductsAction, { refresh: false });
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
        variants: v.variants.map(({ reserved, ...x }) => {
          void reserved;
          // Values of a type that was unticked again are not sent.
          const options = Object.fromEntries(v.variantTypes.map((k) => [k, x.options[k] ?? ""]));
          return { ...x, options, colorHex: options[COLOR_KEY] !== undefined ? x.colorHex : "" };
        }),
      },
      (r) => r.ok && !id && r.data && (onCreated(), router.replace(`/admin/products/${r.data.id}`)),
    );

  const types = variantTypes.filter((t) => v.variantTypes.includes(t.key));
  const labelOf = (x: VariantForm) =>
    types
      .map((t) => x.options[t.key]?.trim())
      .filter(Boolean)
      .join(" · ");

  return (
    <div className="space-y-6">
      <Notice result={save.result ?? dup.result ?? purge.result} />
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
            <VideoField value={v.videoUrl} error={f("videoUrl")} onChange={(x) => set("videoUrl", x)} />
          </Panel>

          <Panel title="Price" description="Every variant uses this unless you fill in its own below.">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Price (Rs.)"
                inputMode="decimal"
                value={v.price}
                error={f("price")}
                onChange={(e) => set("price", e.target.value)}
              />
              <Input
                label="Sale price (Rs.)"
                placeholder="No sale"
                inputMode="decimal"
                value={v.sale}
                error={f("sale")}
                onChange={(e) => set("sale", e.target.value)}
              />
            </div>
          </Panel>

          <Panel
            title="Variant types"
            description="Choose what the variants of this product differ in. Each variant below then gets its own value."
          >
            <fieldset>
              <legend className="sr-only">Variant types</legend>
              <div className="flex flex-wrap gap-2">
                {variantTypes.map((t) => {
                  const on = v.variantTypes.includes(t.key);
                  return (
                    <label
                      key={t.key}
                      className={cn(
                        "flex h-10 cursor-pointer items-center gap-2.5 border px-3.5 text-sm transition-colors focus-within:border-ink",
                        on ? "border-ink bg-sand font-medium" : "border-line bg-white hover:border-ink",
                      )}
                    >
                      <input
                        type="checkbox"
                        className="size-4 accent-ink"
                        checked={on}
                        onChange={() =>
                          set(
                            "variantTypes",
                            variantTypes
                              .map((x) => x.key)
                              .filter((k) => (k === t.key ? !on : v.variantTypes.includes(k))),
                          )
                        }
                      />
                      {t.name}
                    </label>
                  );
                })}
              </div>
            </fieldset>
            {f("variantTypes") && <p className="mt-2 text-xs text-danger">{f("variantTypes")}</p>}
            <p className="mt-3 text-xs text-taupe-strong">
              Leave all unticked for a product with no choices. Types and their default values are set in{" "}
              <Link href="/admin/catalog/variant-attributes" target="_blank" className="underline underline-offset-2">
                Variant attributes
              </Link>
              .
            </p>
          </Panel>

          <Panel
            title={`Variants (${v.variants.length})`}
            aside={
              <Btn variant="outline" onClick={() => set("variants", [...v.variants, emptyVariant()])}>
                <Plus className="size-3.5" /> Add variant
              </Btn>
            }
          >
            <p className="mb-4 text-sm text-taupe-strong">
              For each type, choose a ready-made value or type your own. An empty price follows the product (shown in
              grey). A variant with its own price is only on sale if you give it its own sale price.
            </p>
            {f("variants") && <p className="mb-3 text-sm text-danger">{f("variants")}</p>}
            <div className="space-y-4">
              {v.variants.map((x, i) => {
                const e = (k: string) => f(`variants.${i}.${k}`);
                return (
                  <fieldset key={x.id ?? `new-${i}`} className="border border-line p-4">
                    <legend className="flex items-center gap-2 px-1 text-sm font-medium">
                      {x.name || labelOf(x) || x.sku || `Variant ${i + 1}`}
                      {x.reserved > 0 && (
                        <span className="text-xs font-normal text-preorder">{x.reserved} held by unpaid orders</span>
                      )}
                    </legend>
                    {types.length > 0 && (
                      <div className="mb-3 grid gap-3 sm:grid-cols-4">
                        {types.map((t) => (
                          <OptionField
                            key={t.key}
                            type={t}
                            value={x.options[t.key] ?? ""}
                            hex={x.colorHex}
                            error={e(`options.${t.key}`) ?? (t.key === COLOR_KEY ? e("colorHex") : undefined)}
                            onChange={(value, hex) =>
                              setVariant(i, {
                                options: { ...x.options, [t.key]: value },
                                ...(t.key === COLOR_KEY ? { colorHex: hex } : {}),
                              })
                            }
                          />
                        ))}
                      </div>
                    )}
                    <div className="grid gap-3 sm:grid-cols-4">
                      <Input
                        label="SKU"
                        value={x.sku}
                        error={e("sku")}
                        onChange={(ev) => setVariant(i, { sku: ev.target.value.toUpperCase() })}
                      />
                      <Input
                        label="Price (Rs.)"
                        inputMode="decimal"
                        placeholder={v.price}
                        value={x.price}
                        error={e("price")}
                        onChange={(ev) => setVariant(i, { price: ev.target.value })}
                      />
                      <Input
                        label="Sale price (Rs.)"
                        inputMode="decimal"
                        placeholder={x.price ? "No sale" : v.sale || "No sale"}
                        value={x.sale}
                        error={e("sale")}
                        onChange={(ev) => setVariant(i, { sale: ev.target.value })}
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
                        label="Cost (Rs.)"
                        hint="Private: for profit reports"
                        inputMode="decimal"
                        value={x.cost}
                        onChange={(ev) => setVariant(i, { cost: ev.target.value })}
                      />
                      <Input
                        className="sm:col-span-2"
                        label="Variant name (optional)"
                        placeholder={labelOf(x)}
                        value={x.name}
                        onChange={(ev) => setVariant(i, { name: ev.target.value })}
                      />
                    </div>
                    <details className="mt-3">
                      <summary className="cursor-pointer text-xs text-taupe-strong">Variant photo (optional)</summary>
                      <div className="mt-3">
                        <ImageField
                          label="Photo for this variant"
                          slot="product"
                          value={x.image}
                          onChange={(img) => setVariant(i, { image: img })}
                        />
                      </div>
                    </details>
                    <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
                      <Check
                        label="Available to buy"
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
                              { ...x, id: null, sku: "", stock: NEW_STOCK, reserved: 0, isDefault: false },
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
              {filterAttributes.map((a) => (
                <fieldset key={a.key}>
                  <legend className="mb-1.5 text-[0.66rem] font-medium tracking-[0.12em] uppercase">{a.name}</legend>
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                    {a.values.map((o) => {
                      const key = filterValue(a.key, o.value);
                      return (
                        <Check
                          key={key}
                          label={o.label}
                          checked={v.filterValues.includes(key)}
                          onChange={(e) =>
                            set(
                              "filterValues",
                              e.target.checked ? [...v.filterValues, key] : v.filterValues.filter((x) => x !== key),
                            )
                          }
                        />
                      );
                    })}
                  </div>
                </fieldset>
              ))}
              {!filterAttributes.length && <p className="text-sm text-taupe-strong">No filter attributes yet.</p>}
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
              <Btn
                variant="danger"
                pending={purge.pending}
                onClick={async () => {
                  const ok = await confirmDialog({
                    tone: "danger",
                    title: `Delete “${v.title || "this product"}”?`,
                    message:
                      "This can’t be undone, even if it was ordered. Its reviews and stock alerts are deleted too, and it is taken out of bags, wishlists, collections and promotions. Past orders keep their own copy of what was bought.",
                    typeToConfirm: "DELETE",
                    confirmLabel: "Delete",
                  });
                  if (ok) purge.run({ ids: [id] }, (r) => r.ok && router.replace("/admin/products"));
                }}
              >
                Delete
              </Btn>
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
});
