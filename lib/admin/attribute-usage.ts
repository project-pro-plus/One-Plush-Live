/** Which products use an attribute, and what changes on them when one of its values is edited. No I/O. */
import { filterValuesOf, valuesFor } from "@/lib/catalog/filter-values";
import { variantLabel, type Color } from "@/lib/catalog/variant-base";
import { COLOR_KEY, toOptions, typesOf, valuesOf, type VariantValues } from "@/lib/catalog/variant-types";

export type AttrValue = { value: string; label: string; hex?: string | null };
type UsingVariant = VariantValues & { _id: unknown; name?: string | null };
export type UsingProduct = {
  _id: unknown;
  title: string;
  variantTypes?: string[] | null;
  filterValues?: string[] | null;
  attributes?: Parameters<typeof filterValuesOf>[0]["attributes"];
  variants: UsingVariant[];
};
/** The fields this module reads. */
export const USAGE_FIELDS =
  "title variantTypes filterValues attributes variants._id variants.name variants.color variants.size variants.options";

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** How many products use the attribute, and each of its values (by `value`). */
export function usageOf(attr: { kind: string; key: string; values: AttrValue[] }, products: UsingProduct[]) {
  const byValue: Record<string, number> = {};
  let total = 0;
  for (const p of products) {
    let has: (v: AttrValue) => boolean;
    if (attr.kind === "variant") {
      const types = typesOf(p);
      if (!types.includes(attr.key)) continue;
      const own = p.variants.map((v) => valuesOf(v, types)[attr.key]);
      has = (v) => own.some((x) => same(x, v.label));
    } else {
      const own = valuesFor(filterValuesOf(p), attr.key);
      if (!own.length) continue;
      has = (v) => own.includes(v.value);
    }
    total++;
    for (const v of attr.values) if (has(v)) byValue[v.value] = (byValue[v.value] ?? 0) + 1;
  }
  return { total, byValue };
}

/** A name that only repeats the variant's choices. It is dropped, so the name follows them. */
export const repeatsChoices = (v: UsingVariant) =>
  !!v.name && [variantLabel({ ...v, name: null }), v.color?.name, v.size].includes(v.name);

export type VariantChange = {
  id: unknown;
  set: { options: { key: string; value: string }[]; size?: string; color?: Color };
  dropName: boolean;
};

/**
 * The variants of a product to rewrite after values of a variant type were edited. `clash` is true
 * when two variants would end up with the same choices.
 */
export function editedVariants(p: UsingProduct, key: string, before: AttrValue[], after: AttrValue[]) {
  const types = typesOf(p);
  const none = { types, changes: [] as VariantChange[], clash: false };
  if (!types.includes(key)) return none;
  const edits = before.flatMap((b) => {
    const a = after.find((x) => x.value === b.value);
    return a && (a.label !== b.label || (a.hex ?? "") !== (b.hex ?? "")) ? [{ b, a }] : [];
  });
  const changes: VariantChange[] = [];
  const choices = p.variants.map((v) => {
    const values = valuesOf(v, types);
    const edit = edits.find((e) => same(e.b.label, values[key]));
    if (!edit) return values;
    values[key] = edit.a.label;
    // A swatch picked just for this product is kept.
    const ownHex = v.color?.hex && v.color.hex.toLowerCase() !== (edit.b.hex ?? "").toLowerCase();
    const color =
      key === COLOR_KEY
        ? { name: edit.a.label, hex: (ownHex ? v.color?.hex : edit.a.hex) ?? undefined }
        : (v.color ?? undefined);
    changes.push({
      id: v._id,
      set: { ...toOptions(values, types), ...(color?.name ? { color } : {}) },
      dropName: repeatsChoices(v),
    });
    return values;
  });
  if (!changes.length) return none;
  const keys = choices.map((c) => JSON.stringify(c).toLowerCase());
  return { types, changes, clash: new Set(keys).size < keys.length };
}
