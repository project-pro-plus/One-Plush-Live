/**
 * Variant types (client-safe, no I/O): what a product's variants differ in, e.g. color or size (ml).
 *
 * The types live in Catalogue → Variant attributes. A product lists the keys it uses in
 * `variantTypes`, and each variant holds one value per type: the color in `color` (it has a
 * swatch), every other value in `options`. `size` repeats the first size value for the shop's
 * size filter and product cards.
 */
import type { Color } from "@/lib/catalog/variant-base";

/** The one type that has a swatch. */
export const COLOR_KEY = "color";
export const isSizeKey = (key: string) => /^size(-|$)/.test(key);

export type VariantOption = { key: string; value: string };
export type VariantValues = {
  color?: Color | null;
  size?: string | null;
  options?: { key?: string | null; value?: string | null }[] | null;
};

/** Name for a type that is no longer in the catalogue ("pack-size" → "Pack size"). */
export const typeName = (key: string) => key.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());

/** "50" or "50ml" → "50 ml". Anything else is kept as typed. */
export function withUnit(value: string, unit?: string | null): string {
  const v = value.trim();
  if (!unit) return v;
  const m = /^(\d+(?:[.,]\d+)?)\s*([a-z]*)$/i.exec(v);
  return m && (!m[2] || m[2].toLowerCase() === unit.toLowerCase()) ? `${m[1]} ${unit}` : v;
}

/** Which size type a set of older, free-text sizes belongs to. */
export function sizeKeyFor(sizes: string[]): string {
  const all = (unit: string) => sizes.every((s) => new RegExp(`^\\s*\\d+(?:[.,]\\d+)?\\s*${unit}\\b`, "i").test(s));
  return all("ml") ? "size-ml" : all("g") ? "size-g" : "size";
}

/** The product's variant types. Products saved before they had any are read from their variants. */
export function typesOf(p: { variantTypes?: string[] | null; variants: VariantValues[] }): string[] {
  if (p.variantTypes) return [...p.variantTypes];
  const sizes = p.variants.flatMap((v) => (v.size ? [v.size] : []));
  return [...(p.variants.some((v) => v.color?.name) ? [COLOR_KEY] : []), ...(sizes.length ? [sizeKeyFor(sizes)] : [])];
}

/** One variant's value for each type ("" where it has none). */
export function valuesOf(v: VariantValues, types: string[]): Record<string, string> {
  return Object.fromEntries(
    types.map((key) => {
      if (key === COLOR_KEY) return [key, v.color?.name ?? ""];
      const own = v.options?.find((o) => o.key === key)?.value;
      return [key, own ?? (isSizeKey(key) && !v.options?.length ? (v.size ?? "") : "")];
    }),
  );
}

/** How a variant's values are stored. */
export function toOptions(
  values: Record<string, string>,
  types: string[],
): { options: VariantOption[]; size?: string } {
  const options = types.flatMap((key) => (key !== COLOR_KEY && values[key] ? [{ key, value: values[key] }] : []));
  return { options, size: options.find((o) => isSizeKey(o.key))?.value };
}

/** After an import, which only has color and size columns: brings types and options in line with them. */
export function syncImported(before: string[], variants: VariantValues[]) {
  const found = typesOf({ variants });
  const types = [...before];
  if (found.includes(COLOR_KEY) && !types.includes(COLOR_KEY)) types.unshift(COLOR_KEY);
  const size = found.find(isSizeKey);
  if (size && !types.some(isSizeKey)) types.push(size);
  const sizeKey = types.find(isSizeKey);
  return {
    types,
    options: variants.map((v) => {
      const values = valuesOf(v, types);
      if (sizeKey) values[sizeKey] = v.size ?? "";
      return toOptions(values, types).options;
    }),
  };
}

type Pickable = { options: VariantOption[] };
const valueAt = (v: Pickable, key: string) => v.options.find((o) => o.key === key)?.value;

/** The variant to show when `key` is set to `value`: the one that keeps most of the other choices. */
export function pickVariant<V extends Pickable>(variants: V[], current: V, key: string, value: string) {
  const kept = (v: V) => current.options.filter((o) => o.key !== key && valueAt(v, o.key) === o.value).length;
  let best: V | undefined;
  for (const v of variants) if (valueAt(v, key) === value && (!best || kept(v) > kept(best))) best = v;
  const exact = !!best && current.options.every((o) => o.key === key || valueAt(best, o.key) === o.value);
  return { variant: best, exact };
}
