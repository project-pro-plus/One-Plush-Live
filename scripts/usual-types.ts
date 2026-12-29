/** The usual variant types as attribute records, with the shop's own sizes and colors added. */
import { slugify } from "@/lib/admin/fields";
import { COLOR_KEY, sizeKeyFor, withUnit } from "@/lib/catalog/variant-types";

/** The usual types, only used to fill the database. The site itself reads the database. */
const USUAL_TYPES: { key: string; name: string; unit?: string; values: { label: string; hex?: string }[] }[] = [
  {
    key: COLOR_KEY,
    name: "Color",
    values: [
      { label: "Black", hex: "#111111" },
      { label: "White", hex: "#ffffff" },
      { label: "Nude", hex: "#d9b99b" },
      { label: "Pink", hex: "#e8a0b0" },
      { label: "Red", hex: "#b3202c" },
      { label: "Berry", hex: "#7a2e47" },
      { label: "Brown", hex: "#6b4431" },
    ],
  },
  {
    key: "size-ml",
    name: "Size (ml)",
    unit: "ml",
    values: [10, 15, 30, 50, 75, 100, 150, 200, 250].map((n) => ({ label: `${n} ml` })),
  },
  {
    key: "size-g",
    name: "Size (g)",
    unit: "g",
    values: [5, 10, 15, 20, 30, 50, 100, 200].map((n) => ({ label: `${n} g` })),
  },
  {
    key: "pack",
    name: "Pack",
    values: ["Single", "Pack of 2", "Pack of 3", "Pack of 5", "Gift set"].map((label) => ({ label })),
  },
  {
    key: "scent",
    name: "Scent",
    values: ["Unscented", "Vanilla", "Rose", "Coconut", "Citrus", "Lavender"].map((label) => ({ label })),
  },
];

type Value = { value: string; label: string; hex?: string };

export function usualTypes(sizes: string[], colors: { label: string; hex?: string }[] = []) {
  return USUAL_TYPES.map((t) => {
    const own =
      t.key === COLOR_KEY
        ? colors
        : t.unit
          ? sizes.filter((s) => sizeKeyFor([s]) === t.key).map((s) => ({ label: withUnit(s, t.unit) }))
          : [];
    const values = new Map<string, Value>();
    for (const v of [...t.values, ...own]) {
      const value = slugify(v.label);
      if (value && !values.has(value)) values.set(value, { value, ...v });
    }
    const list = [...values.values()];
    // Smallest size first; "8 g (mini)" sorts as 8.
    if (t.unit) list.sort((a, b) => parseFloat(a.label.replace(",", ".")) - parseFloat(b.label.replace(",", ".")));
    return { key: t.key, name: t.name, kind: "variant" as const, ...(t.unit ? { unit: t.unit } : {}), values: list };
  });
}
