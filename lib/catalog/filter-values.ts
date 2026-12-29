/**
 * A product's filter values (client-safe, no I/O), kept as "attribute:value" ("concern:dryness") in
 * `filterValues`. The attributes and their values come from Catalogue → Filter attributes.
 */
export type FilterAttribute = { key: string; name: string; values: { value: string; label: string }[] };

export const filterValue = (key: string, value: string) => `${key}:${value}`;
export const valuesFor = (list: string[], key: string) =>
  list.flatMap((x) => (x.startsWith(`${key}:`) ? [x.slice(key.length + 1)] : []));

type OldAttributes = Partial<Record<"skinTypes" | "concerns" | "finish" | "preferences", string[] | null>>;

/**
 * Products saved before December 2026 kept four fixed lists instead. `npm run attributes` copies them;
 * reading them here means a product opened before that still shows its values.
 */
export function filterValuesOf(p: { filterValues?: string[] | null; attributes?: OldAttributes | null }): string[] {
  if (p.filterValues) return [...p.filterValues];
  const a = p.attributes ?? {};
  const old: [string, string[] | null | undefined][] = [
    ["skin-type", a.skinTypes],
    ["concern", a.concerns],
    ["finish", a.finish],
    ["preference", a.preferences],
  ];
  return old.flatMap(([key, values]) => (values ?? []).map((v) => filterValue(key, v)));
}
