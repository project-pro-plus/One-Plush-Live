"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import {
  Btn,
  Check,
  ConfirmBtn,
  Input,
  Notice,
  Select,
  TextArea,
  freshAfterCreate,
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
  type AttributeInput,
  type BrandInput,
  type CategoryInput,
  type CollectionInput,
} from "@/lib/admin/catalog-schemas";
import { slugify } from "@/lib/admin/fields";
import { COLOR_KEY, withUnit } from "@/lib/catalog/variant-types";
import { control } from "@/components/admin/ui-classes";
import { confirmDialog } from "@/components/ui/confirm-dialog";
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

export const BrandForm = freshAfterCreate(function BrandForm({
  id,
  initial,
  onCreated,
}: {
  onCreated: () => void;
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
        onSave={() =>
          save.run(
            v,
            (r) => r.ok && !id && r.data && (onCreated(), router.replace(`/admin/catalog/brands/${r.data.id}`)),
          )
        }
        onDelete={id ? () => del.run(id, (r) => r.ok && router.replace("/admin/catalog/brands")) : undefined}
        deleting={del.pending}
      />
    </div>
  );
});

export const CategoryForm = freshAfterCreate(function CategoryForm({
  id,
  initial,
  parents,
  onCreated,
}: {
  onCreated: () => void;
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
          save.run(
            v,
            (r) => r.ok && !id && r.data && (onCreated(), router.replace(`/admin/catalog/categories/${r.data.id}`)),
          )
        }
        onDelete={id ? () => del.run(id, (r) => r.ok && router.replace("/admin/catalog/categories")) : undefined}
        deleting={del.pending}
      />
    </div>
  );
});

type ValueRow = { id: number; value: string; label: string; hex: string };
const NEW_HEX = "#c9a96e";

export const AttributeForm = freshAfterCreate(function AttributeForm({
  id,
  path,
  usage,
  initial,
  onCreated,
}: {
  onCreated: () => void;
  id: string | null;
  /** The list this attribute belongs to. */
  path: string;
  /** Products using it, in all and per value. */
  usage: { total: number; byValue: Record<string, number> };
  initial: Required<AttributeInput>;
}) {
  const router = useRouter();
  const isVariant = initial.kind === "variant";
  const isColor = initial.key === COLOR_KEY;
  const [v, setV] = useState({ key: initial.key, name: initial.name, unit: initial.unit });
  const [keyTouched, setKeyTouched] = useState(!!id);
  /** The row just added takes the cursor. */
  const [newest, setNewest] = useState(-1);
  const [rows, setRows] = useState<ValueRow[]>(() =>
    initial.values.length
      ? initial.values.map((x, i) => ({ id: i, value: x.value, label: x.label, hex: x.hex ?? NEW_HEX }))
      : [{ id: 0, value: "", label: "", hex: NEW_HEX }],
  );
  const save = useAdminAction((x: AttributeInput) => saveAttributeAction(id, x));
  const del = useAdminAction((x: string) => deleteAttributeAction(x), { refresh: false });
  const f = save.fieldError;
  const patch = (i: number, p: Partial<ValueRow>) => setRows(rows.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const add = (at = rows.length) => {
    const rowId = Math.max(0, newest, ...rows.map((r) => r.id)) + 1;
    setNewest(rowId);
    setRows([...rows.slice(0, at), { id: rowId, value: "", label: "", hex: NEW_HEX }, ...rows.slice(at)]);
  };
  const move = (i: number, d: -1 | 1) => {
    const next = [...rows];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setRows(next);
  };
  // Empty rows are ignored. A saved value keeps its slug when renamed: that is how its products are found.
  const taken = new Set(rows.filter((r) => r.label.trim()).map((r) => r.value));
  const filled = rows.flatMap((r) => {
    const label = withUnit(r.label, v.unit);
    if (!label) return [];
    let value = r.value;
    for (let n = 1; !value; n++) {
      const slug = `${slugify(label).slice(0, 74) || "value"}${n > 1 ? `-${n}` : ""}`;
      if (!taken.has(slug)) value = slug;
    }
    taken.add(value);
    return [{ ...r, label, value }];
  });
  const values = filled.map((r) => ({ label: r.label, value: r.value, ...(isColor ? { hex: r.hex } : {}) }));
  const products = (n: number) => `${n} product${n === 1 ? "" : "s"}`;
  /** Used values that were edited. */
  const edited = initial.values.flatMap((old) => {
    const now = filled.find((r) => r.value === old.value);
    const changed = now && (now.label !== old.label || (isColor && now.hex !== (old.hex ?? NEW_HEX)));
    return isVariant && changed && usage.byValue[old.value] ? [{ from: old.label, to: now.label }] : [];
  });
  const submit = async () => {
    if (
      edited.length &&
      !(await confirmDialog({
        title: "Change the products too?",
        message: `This also changes the variants of the products that use ${edited.map((e) => (e.from === e.to ? `“${e.from}”` : `“${e.from}” (now “${e.to}”)`)).join(", ")}.`,
        confirmLabel: "Save",
      }))
    )
      return;
    save.run({ ...v, kind: initial.kind, position: initial.position, values }, (r) => {
      if (!r.ok) return;
      if (id) setRows(filled);
      else if (r.data) {
        onCreated();
        router.replace(`${path}/${r.data.id}`);
      }
    });
  };
  const valuesError =
    f("values") ??
    values.map((_, i) => f(`values.${i}.label`) ?? f(`values.${i}.value`) ?? f(`values.${i}.hex`)).find(Boolean);

  return (
    <div className="max-w-2xl space-y-6">
      <Notice result={save.result ?? del.result} />
      <Panel title="Attribute">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Name"
            placeholder={isVariant ? "Size (oz)" : "Coverage"}
            value={v.name}
            error={f("name") ?? (isVariant ? f("key") : undefined)}
            onChange={(e) =>
              setV({ ...v, name: e.target.value, key: keyTouched ? v.key : slugify(e.target.value).slice(0, 80) })
            }
          />
          {!isVariant && (
            <Input
              label="Key"
              hint={id ? "Fixed: products and links use it." : "Used in filter links. It can’t be changed later."}
              disabled={!!id}
              value={v.key}
              error={f("key")}
              onChange={(e) => (setKeyTouched(true), setV({ ...v, key: e.target.value }))}
            />
          )}
          {isVariant && !isColor && (
            <Input
              label="Unit (optional)"
              placeholder="ml"
              maxLength={10}
              hint={v.unit.trim() ? `Typing 50 gives “50 ${v.unit.trim()}”` : "Added when only a number is typed"}
              value={v.unit}
              error={f("unit")}
              onChange={(e) => setV({ ...v, unit: e.target.value })}
            />
          )}
        </div>
      </Panel>
      <Panel
        title={`${isVariant ? "Default values" : "Values"} (${filled.length})`}
        description={
          isVariant
            ? "Offered on every variant. Staff can still type another value on a product."
            : "Shown in this order in the shop and on products."
        }
        aside={
          <Btn variant="outline" onClick={() => add()}>
            <Plus className="size-3.5" /> Add value
          </Btn>
        }
      >
        {usage.total > 0 && (
          <p role="note" className="mb-4 border border-champagne bg-sand/60 px-3 py-2 text-sm">
            Used by {products(usage.total)}.{" "}
            {isVariant
              ? "If you edit a value here, the product variants that use it change too. Orders already placed stay as they are. "
              : "If you rename a value here, it changes on its products too. "}
            A value in use can’t be removed{isColor ? "" : ", and this attribute can’t be deleted,"} until no product
            uses it.
          </p>
        )}
        {valuesError && <p className="mb-3 text-sm text-danger">{valuesError}</p>}
        <ul className="space-y-2">
          {rows.map((r, i) => (
            <li key={r.id} className="flex items-center gap-2">
              {isColor && (
                <input
                  type="color"
                  aria-label={`Swatch for ${r.label || "new color"}`}
                  value={r.hex}
                  onChange={(e) => patch(i, { hex: e.target.value })}
                  className="h-10 w-11 shrink-0 border border-line bg-white"
                />
              )}
              <input
                aria-label={`Value ${i + 1}`}
                className={control}
                maxLength={isVariant && !isColor ? 30 : 60}
                value={r.label}
                autoFocus={r.id === newest}
                onChange={(e) => patch(i, { label: e.target.value })}
                onBlur={() => r.label !== withUnit(r.label, v.unit) && patch(i, { label: withUnit(r.label, v.unit) })}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" || !r.label.trim()) return;
                  e.preventDefault();
                  add(i + 1);
                }}
              />
              {!!r.value && !!usage.byValue[r.value] && (
                <span className="shrink-0 text-xs whitespace-nowrap text-taupe-strong">
                  {products(usage.byValue[r.value])}
                </span>
              )}
              <span className="flex shrink-0">
                <Btn
                  variant="ghost"
                  className="px-2"
                  aria-label={`Move ${r.label || "value"} up`}
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                >
                  <ArrowUp className="size-4" />
                </Btn>
                <Btn
                  variant="ghost"
                  className="px-2"
                  aria-label={`Move ${r.label || "value"} down`}
                  disabled={i === rows.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <ArrowDown className="size-4" />
                </Btn>
                <Btn
                  variant="ghost"
                  className="px-2"
                  aria-label={`Remove ${r.label || "value"}`}
                  title={r.value && usage.byValue[r.value] ? "Used by products" : undefined}
                  disabled={!!r.value && !!usage.byValue[r.value]}
                  onClick={() => setRows(rows.filter((_, j) => j !== i))}
                >
                  <Trash2 className="size-4" />
                </Btn>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-taupe-strong">Press Enter to add the next one.</p>
      </Panel>
      <Actions
        what="attribute"
        pending={save.pending}
        onSave={submit}
        onDelete={id && !isColor && !usage.total ? () => del.run(id, (r) => r.ok && router.replace(path)) : undefined}
        deleting={del.pending}
      />
    </div>
  );
});

export const CollectionForm = freshAfterCreate(function CollectionForm({
  id,
  initial,
  onCreated,
}: {
  onCreated: () => void;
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
            (r) => r.ok && !id && r.data && (onCreated(), router.replace(`/admin/catalog/collections/${r.data.id}`)),
          )
        }
        onDelete={id ? () => del.run(id, (r) => r.ok && router.replace("/admin/catalog/collections")) : undefined}
        deleting={del.pending}
      />
    </div>
  );
});
