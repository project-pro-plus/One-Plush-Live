"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Trash2 } from "lucide-react";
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
import { RichText } from "@/components/admin/rich-text";
import { SeoFields } from "@/components/admin/seo-fields";
import { Panel } from "@/components/admin/ui";
import {
  deleteAttributeAction,
  deleteBrandAction,
  deleteCategoryAction,
  deleteCollectionAction,
  saveAttributeAction,
  saveBrandAction,
  saveCategoryAction,
  saveCollectionAction,
} from "@/lib/actions/admin/catalog";
import {
  VARIANT_KEYS,
  type AttributeInput,
  type BrandInput,
  type CategoryInput,
  type CollectionInput,
} from "@/lib/admin/catalog-schemas";
import { slugify } from "@/lib/admin/fields";
import { control } from "@/components/admin/ui-classes";
import type { MediaAsset } from "@/lib/media/url";

type Img = MediaAsset | null;
type WithImages<T, K extends string> = Omit<T, K> & { [P in K]: Img };

/** Save bar shared by the catalogue forms. */
function Actions({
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
        <ConfirmBtn
          variant="danger"
          pending={deleting}
          question={`Delete this ${what}? This can’t be undone.`}
          onConfirm={onDelete}
        >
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

function useSlug(initial: string, isNew: boolean) {
  const [touched, setTouched] = useState(!isNew);
  return {
    touched,
    touch: () => setTouched(true),
    follow: (name: string, cur: string) => (touched ? cur : slugify(name)) || initial,
  };
}

export function BrandForm({
  id,
  initial,
}: {
  id: string | null;
  initial: WithImages<Required<BrandInput>, "logo" | "banner">;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const save = useAdminAction((x: typeof v) => saveBrandAction(id, x));
  const del = useAdminAction((x: string) => deleteBrandAction(x), { refresh: false });
  const slug = useSlug("", !id);
  const f = save.fieldError;
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((p) => ({ ...p, [k]: val }));
  return (
    <div className="space-y-6">
      <Notice result={save.result ?? del.result} />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <Panel title="Brand">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Name"
                value={v.name}
                error={f("name")}
                onChange={(e) =>
                  setV((p) => ({ ...p, name: e.target.value, slug: slug.follow(e.target.value, p.slug) }))
                }
              />
              <Input
                label="Web address"
                hint={`/brands/${v.slug || "…"}`}
                value={v.slug}
                error={f("slug")}
                onChange={(e) => (slug.touch(), set("slug", e.target.value))}
              />
              <Input
                label="City of origin"
                placeholder="Seoul"
                value={v.origin}
                onChange={(e) => set("origin", e.target.value)}
              />
              <Input label="Country" value={v.country} onChange={(e) => set("country", e.target.value)} />
            </div>
            <div className="mt-4">
              <RichText label="About the brand" value={v.description} onChange={(h) => set("description", h)} />
            </div>
          </Panel>
          <Panel title="Images">
            <div className="grid gap-6">
              <ImageField label="Logo" slot="brand-logo" value={v.logo} onChange={(x) => set("logo", x)} />
              <ImageField
                label="Brand page banner"
                slot="brand-banner"
                value={v.banner}
                onChange={(x) => set("banner", x)}
              />
            </div>
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="Visibility">
            <div className="space-y-3">
              <Check label="Shown in the store" checked={v.active} onChange={(e) => set("active", e.target.checked)} />
              <Check
                label="Featured (in the home page brand slider)"
                checked={v.featured}
                onChange={(e) => set("featured", e.target.checked)}
              />
              <Input
                label="Order"
                type="number"
                min={0}
                value={v.position}
                onChange={(e) => set("position", Number(e.target.value))}
              />
            </div>
          </Panel>
          <Panel title="Search engines">
            <SeoFields value={v.seo} onChange={(x) => set("seo", x)} />
          </Panel>
        </div>
      </div>
      <Actions
        what="brand"
        pending={save.pending}
        onSave={() => save.run(v, (r) => r.ok && !id && r.data && router.replace(`/admin/catalog/brands/${r.data.id}`))}
        onDelete={id ? () => del.run(id, (r) => r.ok && router.replace("/admin/catalog/brands")) : undefined}
        deleting={del.pending}
      />
    </div>
  );
}

export function CategoryForm({
  id,
  initial,
  parents,
}: {
  id: string | null;
  initial: WithImages<Required<CategoryInput>, "image" | "banner">;
  parents: { id: string; label: string }[];
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const save = useAdminAction((x: typeof v) => saveCategoryAction(id, x));
  const del = useAdminAction((x: string) => deleteCategoryAction(x), { refresh: false });
  const slug = useSlug("", !id);
  const f = save.fieldError;
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((p) => ({ ...p, [k]: val }));
  return (
    <div className="space-y-6">
      <Notice result={save.result ?? del.result} />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <Panel title="Category">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Name"
                value={v.name}
                error={f("name")}
                onChange={(e) =>
                  setV((p) => ({ ...p, name: e.target.value, slug: slug.follow(e.target.value, p.slug) }))
                }
              />
              <Input
                label="Web address part"
                hint="Changing it changes the page address."
                value={v.slug}
                error={f("slug")}
                onChange={(e) => (slug.touch(), set("slug", e.target.value))}
              />
              <Select
                label="Inside"
                value={v.parent ?? ""}
                onChange={(e) => set("parent", e.target.value || null)}
                className="sm:col-span-2"
              >
                <option value="">— Top level —</option>
                {parents
                  .filter((p) => p.id !== id)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
              </Select>
            </div>
            <TextArea
              className="mt-4"
              label="Short description"
              rows={3}
              maxLength={2000}
              value={v.description}
              onChange={(e) => set("description", e.target.value)}
            />
          </Panel>
          <Panel title="Images">
            <div className="grid gap-6">
              <ImageField
                label="Home page tile"
                slot="category-tile"
                value={v.image}
                onChange={(x) => set("image", x)}
              />
              <ImageField
                label="Category page banner"
                slot="category-banner"
                value={v.banner}
                onChange={(x) => set("banner", x)}
              />
            </div>
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="Visibility">
            <div className="space-y-3">
              <Check label="Shown in the store" checked={v.active} onChange={(e) => set("active", e.target.checked)} />
              <Check
                label="Shown in the menu"
                checked={v.showInMenu}
                onChange={(e) => set("showInMenu", e.target.checked)}
              />
              <Input
                label="Order"
                type="number"
                min={0}
                value={v.position}
                onChange={(e) => set("position", Number(e.target.value))}
              />
            </div>
          </Panel>
          <Panel title="Search engines">
            <SeoFields value={v.seo} onChange={(x) => set("seo", x)} />
          </Panel>
        </div>
      </div>
      <Actions
        what="category"
        pending={save.pending}
        onSave={() =>
          save.run(v, (r) => r.ok && !id && r.data && router.replace(`/admin/catalog/categories/${r.data.id}`))
        }
        onDelete={id ? () => del.run(id, (r) => r.ok && router.replace("/admin/catalog/categories")) : undefined}
        deleting={del.pending}
      />
    </div>
  );
}

export function AttributeForm({ id, initial }: { id: string | null; initial: Required<AttributeInput> }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [valuesText, setValuesText] = useState(initial.values.map((x) => x.label).join("\n"));
  const save = useAdminAction((x: typeof v) => saveAttributeAction(id, x));
  const del = useAdminAction((x: string) => deleteAttributeAction(x), { refresh: false });
  const f = save.fieldError;
  const isVariant = VARIANT_KEYS.includes(initial.key);
  const isColor = initial.key === "color";
  const [colors, setColors] = useState(initial.values.map((x) => ({ ...x, hex: x.hex ?? "#c9a96e" })));
  const slugOf = (label: string) => initial.values.find((x) => x.label === label)?.value ?? slugify(label);
  const values = isColor
    ? colors
        .filter((c) => c.label.trim())
        .map((c) => ({ label: c.label.trim(), value: slugOf(c.label.trim()), hex: c.hex }))
    : lines(valuesText).map((label) => ({ label, value: slugOf(label) }));
  return (
    <div className="max-w-2xl space-y-6">
      <Notice result={save.result ?? del.result} />
      <Panel title="Attribute">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Name" value={v.name} error={f("name")} onChange={(e) => setV({ ...v, name: e.target.value })} />
          <Input
            label="Key"
            hint={isVariant ? "Fixed for variant attributes." : "Used in filter links. Don’t change it once in use."}
            disabled={isVariant}
            value={v.key}
            error={f("key")}
            onChange={(e) => setV({ ...v, key: e.target.value })}
          />
        </div>
        {isColor ? (
          <div className="mt-4 space-y-2">
            <p className="text-[0.66rem] font-medium tracking-[0.12em] uppercase">Colors</p>
            {colors.map((c, i) => (
              <div key={i} className="flex gap-2">
                <input
                  type="color"
                  aria-label={`Swatch for ${c.label || "new color"}`}
                  value={c.hex}
                  onChange={(e) => setColors(colors.map((x, j) => (j === i ? { ...x, hex: e.target.value } : x)))}
                  className="h-10 w-11 shrink-0 border border-line bg-white"
                />
                <input
                  aria-label="Color name"
                  className={control}
                  value={c.label}
                  onChange={(e) => setColors(colors.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                />
                <Btn
                  variant="ghost"
                  aria-label={`Remove ${c.label || "color"}`}
                  onClick={() => setColors(colors.filter((_, j) => j !== i))}
                >
                  <Trash2 className="size-4" />
                </Btn>
              </div>
            ))}
            {f("values") && <p className="text-xs text-danger">{f("values")}</p>}
            <Btn variant="outline" onClick={() => setColors([...colors, { value: "", label: "", hex: "#c9a96e" }])}>
              Add color
            </Btn>
          </div>
        ) : (
          <TextArea
            className="mt-4"
            label="Values (one per line)"
            rows={8}
            value={valuesText}
            error={f("values")}
            onChange={(e) => setValuesText(e.target.value)}
          />
        )}
        {isVariant && (
          <p className="mt-3 text-xs text-taupe-strong">
            These are suggestions for new variants. Products already saved keep the size or color they have.
          </p>
        )}
      </Panel>
      <Actions
        what="attribute"
        pending={save.pending}
        onSave={() =>
          save.run(
            { ...v, values },
            (r) => r.ok && !id && r.data && router.replace(`/admin/catalog/attributes/${r.data.id}`),
          )
        }
        onDelete={
          id && !isVariant ? () => del.run(id, (r) => r.ok && router.replace("/admin/catalog/attributes")) : undefined
        }
        deleting={del.pending}
      />
    </div>
  );
}

export function CollectionForm({
  id,
  initial,
}: {
  id: string | null;
  initial: WithImages<Required<CollectionInput>, "banner">;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [list, setList] = useState(initial.products.join("\n"));
  const save = useAdminAction((x: typeof v) => saveCollectionAction(id, x));
  const del = useAdminAction((x: string) => deleteCollectionAction(x), { refresh: false });
  const slug = useSlug("", !id);
  const f = save.fieldError;
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((p) => ({ ...p, [k]: val }));
  const products = lines(list).map((l) => l.replace(/^.*\/p\//, "").replace(/[?#].*$/, ""));
  return (
    <div className="space-y-6">
      <Notice result={save.result ?? del.result} />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <Panel title="Collection">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Name"
                value={v.name}
                error={f("name")}
                onChange={(e) =>
                  setV((p) => ({ ...p, name: e.target.value, slug: slug.follow(e.target.value, p.slug) }))
                }
              />
              <Input
                label="Web address"
                hint={`/collections/${v.slug || "…"}`}
                value={v.slug}
                error={f("slug")}
                onChange={(e) => (slug.touch(), set("slug", e.target.value))}
              />
            </div>
            <TextArea
              className="mt-4"
              label="Description"
              rows={3}
              value={v.description}
              onChange={(e) => set("description", e.target.value)}
            />
            <TextArea
              className="mt-4"
              label="Products, in order"
              hint="One per line: paste the product page link or its address, e.g. laneige-lip-sleeping-mask-berry"
              rows={10}
              value={list}
              error={f("products")}
              onChange={(e) => setList(e.target.value)}
            />
          </Panel>
          <Panel title="Banner">
            <ImageField
              label="Collection banner"
              slot="category-banner"
              value={v.banner}
              onChange={(x) => set("banner", x)}
            />
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="Visibility">
            <Check label="Shown in the store" checked={v.active} onChange={(e) => set("active", e.target.checked)} />
          </Panel>
          <Panel title="Search engines">
            <SeoFields value={v.seo} onChange={(x) => set("seo", x)} />
          </Panel>
        </div>
      </div>
      <Actions
        what="collection"
        pending={save.pending}
        onSave={() =>
          save.run(
            { ...v, products },
            (r) => r.ok && !id && r.data && router.replace(`/admin/catalog/collections/${r.data.id}`),
          )
        }
        onDelete={id ? () => del.run(id, (r) => r.ok && router.replace("/admin/catalog/collections")) : undefined}
        deleting={del.pending}
      />
    </div>
  );
}
