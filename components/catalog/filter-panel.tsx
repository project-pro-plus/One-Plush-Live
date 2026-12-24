"use client";

import { useState } from "react";
import { Check, Star } from "lucide-react";
import { cn } from "cn";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useListing } from "@/components/catalog/listing-state";
import type { Filters } from "@/lib/catalog/filters";
import type { Facet, FacetKey, ListingResult } from "@/lib/catalog/types";

const SHOW = 8;

/** Facet checkboxes, price range and toggles. Used in the desktop sidebar and the mobile sheet. */
export function FilterPanel({ result, idPrefix }: { result: ListingResult; idPrefix: string }) {
  const { filters, update } = useListing();
  const open = [
    ...result.facets.slice(0, 3).map((f) => f.key),
    ...result.facets.filter((f) => filters[f.key].length).map((f) => f.key),
    ...(filters.min != null || filters.max != null ? ["price"] : []),
  ];

  return (
    <div className="space-y-1">
      {(result.toggles.sale > 0 || filters.sale) && (
        <Toggle
          id={`${idPrefix}-sale`}
          checked={filters.sale}
          onChange={(v) => update({ sale: v })}
          label="On sale"
          count={result.toggles.sale}
        />
      )}
      {(result.toggles.rating4 > 0 || filters.rating) && (
        <Toggle
          id={`${idPrefix}-rating`}
          checked={filters.rating === 4}
          onChange={(v) => update({ rating: v ? 4 : null })}
          label={
            <span className="inline-flex items-center gap-1">
              4 <Star className="size-3 fill-champagne stroke-champagne" aria-label="stars" /> &amp; up
            </span>
          }
          count={result.toggles.rating4}
        />
      )}

      <Accordion type="multiple" defaultValue={[...new Set(open)]} className="border-t border-line">
        {result.facets.map((facet) => (
          <AccordionItem key={facet.key} value={facet.key} className="border-line">
            <AccordionTrigger className="rounded-none py-4 text-xs font-medium tracking-[0.16em] uppercase hover:no-underline">
              <span>
                {facet.label}
                {filters[facet.key].length > 0 && (
                  <span className="ml-2 text-brand-accent-text">({filters[facet.key].length})</span>
                )}
              </span>
            </AccordionTrigger>
            <AccordionContent>
              <FacetOptions facet={facet} idPrefix={idPrefix} />
            </AccordionContent>
          </AccordionItem>
        ))}
        {result.price.max > result.price.min && (
          <AccordionItem value="price" className="border-line">
            <AccordionTrigger className="rounded-none py-4 text-xs font-medium tracking-[0.16em] uppercase hover:no-underline">
              Price (Rs.)
            </AccordionTrigger>
            <AccordionContent>
              <PriceRange
                key={`${filters.min}-${filters.max}`}
                bounds={result.price}
                filters={filters}
                idPrefix={idPrefix}
              />
            </AccordionContent>
          </AccordionItem>
        )}
      </Accordion>
    </div>
  );
}

function FacetOptions({ facet, idPrefix }: { facet: Facet; idPrefix: string }) {
  const { filters, update } = useListing();
  const [all, setAll] = useState(false);
  const selected = filters[facet.key] as string[];
  const values = all ? facet.values : facet.values.slice(0, SHOW);

  const toggle = (value: string) => {
    const next = selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value];
    update({ [facet.key]: next } as Partial<Filters>);
  };

  return (
    <fieldset>
      <legend className="sr-only">{facet.label}</legend>
      <ul className="space-y-0.5">
        {values.map((v) => {
          const id = `${idPrefix}-${facet.key}-${v.value}`;
          const checked = selected.includes(v.value);
          return (
            <li key={v.value}>
              <label
                htmlFor={id}
                className={cn(
                  "flex min-h-10 cursor-pointer items-center gap-3 text-sm",
                  v.count === 0 && !checked && "text-taupe",
                )}
              >
                <input
                  id={id}
                  type="checkbox"
                  className="peer sr-only"
                  checked={checked}
                  onChange={() => toggle(v.value)}
                />
                <span
                  aria-hidden="true"
                  className="grid size-[1.125rem] shrink-0 place-items-center border border-ink/40 transition-colors peer-checked:border-ink peer-checked:bg-ink peer-focus-visible:ring-2 peer-focus-visible:ring-ink/40 peer-focus-visible:ring-offset-2"
                >
                  {checked && <Check className="size-3 stroke-[2.5] text-cream" />}
                </span>
                {facet.key === "shade" && <ShadeDot family={v.value} />}
                <span className="flex-1">{v.label}</span>
                <span className="text-xs text-taupe-strong tabular-nums">{v.count}</span>
              </label>
            </li>
          );
        })}
      </ul>
      {facet.values.length > SHOW && (
        <button
          type="button"
          onClick={() => setAll((a) => !a)}
          className="mt-2 text-xs text-taupe-strong underline underline-offset-4 hover:text-ink"
        >
          {all ? "Show fewer" : `Show all ${facet.values.length}`}
        </button>
      )}
    </fieldset>
  );
}

/** Representative colour per shade family (display only). */
const FAMILY_HEX: Record<string, string> = {
  nude: "#c99a86",
  pink: "#d9768a",
  berry: "#8e3550",
  coral: "#e0806b",
  red: "#b3263a",
  brown: "#7a4b35",
  plum: "#6d3556",
  peach: "#efa98a",
  light: "#f0d5bf",
  medium: "#c99a74",
  tan: "#a8754f",
  deep: "#6b4230",
};

function ShadeDot({ family }: { family: string }) {
  const hex = FAMILY_HEX[family];
  if (!hex) return null;
  return <span aria-hidden="true" className="size-3.5 rounded-full ring-1 ring-ink/10" style={{ background: hex }} />;
}

function Toggle({
  id,
  checked,
  onChange,
  label,
  count,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  label: React.ReactNode;
  count: number;
}) {
  return (
    <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm">
      <span className="flex items-center gap-2">
        {label}
        <span className="text-xs text-taupe-strong tabular-nums">({count})</span>
      </span>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative h-6 w-10 rounded-full bg-line transition-colors peer-checked:bg-ink peer-focus-visible:ring-2 peer-focus-visible:ring-ink/40 peer-focus-visible:ring-offset-2 after:absolute after:top-1 after:left-1 after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4"
      />
    </label>
  );
}

function PriceRange({
  bounds,
  filters,
  idPrefix,
}: {
  bounds: ListingResult["price"];
  filters: Filters;
  idPrefix: string;
}) {
  const { update } = useListing();
  const [min, setMin] = useState(filters.min?.toString() ?? "");
  const [max, setMax] = useState(filters.max?.toString() ?? "");

  const apply = () => {
    const toNum = (s: string) => (/^\d{1,9}$/.test(s.replace(/,/g, "")) ? Number(s.replace(/,/g, "")) : null);
    let lo = toNum(min);
    let hi = toNum(max);
    if (lo != null && hi != null && lo > hi) [lo, hi] = [hi, lo];
    update({ min: lo, max: hi });
  };

  const field =
    "h-11 w-full min-w-0 border border-line bg-white px-3 text-sm tabular-nums outline-none focus:border-ink";
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
    >
      <div className="flex items-center gap-2">
        <label htmlFor={`${idPrefix}-min`} className="sr-only">
          Minimum price in rupees
        </label>
        <input
          id={`${idPrefix}-min`}
          inputMode="numeric"
          placeholder={bounds.min.toLocaleString("en-LK")}
          value={min}
          onChange={(e) => setMin(e.target.value)}
          className={field}
        />
        <span className="text-taupe-strong" aria-hidden="true">
          –
        </span>
        <label htmlFor={`${idPrefix}-max`} className="sr-only">
          Maximum price in rupees
        </label>
        <input
          id={`${idPrefix}-max`}
          inputMode="numeric"
          placeholder={bounds.max.toLocaleString("en-LK")}
          value={max}
          onChange={(e) => setMax(e.target.value)}
          className={field}
        />
      </div>
      <div className="flex gap-3">
        <button
          type="submit"
          className="h-10 flex-1 border border-ink text-xs tracking-[0.14em] uppercase transition-colors hover:bg-ink hover:text-cream"
        >
          Apply
        </button>
        {(filters.min != null || filters.max != null) && (
          <button
            type="button"
            onClick={() => update({ min: null, max: null })}
            className="h-10 px-2 text-xs text-taupe-strong underline underline-offset-4"
          >
            Clear
          </button>
        )}
      </div>
    </form>
  );
}

/** Removable chips for the active refinements, plus "Clear all". */
export function ActiveFilters({ result }: { result: ListingResult }) {
  const { filters, update } = useListing();
  const chips: { key: string; label: string; clear: () => void }[] = [];
  for (const facet of result.facets) {
    for (const value of filters[facet.key] as string[]) {
      const label = facet.values.find((v) => v.value === value)?.label ?? value;
      chips.push({
        key: `${facet.key}:${value}`,
        label,
        clear: () =>
          update({ [facet.key]: (filters[facet.key] as string[]).filter((v) => v !== value) } as Partial<Filters>),
      });
    }
  }
  if (filters.sale) chips.push({ key: "sale", label: "On sale", clear: () => update({ sale: false }) });
  if (filters.rating)
    chips.push({ key: "rating", label: `${filters.rating}★ & up`, clear: () => update({ rating: null }) });
  if (filters.min != null || filters.max != null) {
    const fmt = (n: number | null) => (n == null ? "" : `Rs. ${n.toLocaleString("en-LK")}`);
    chips.push({
      key: "price",
      label:
        filters.min != null && filters.max != null
          ? `${fmt(filters.min)} – ${fmt(filters.max)}`
          : filters.min != null
            ? `From ${fmt(filters.min)}`
            : `Up to ${fmt(filters.max)}`,
      clear: () => update({ min: null, max: null }),
    });
  }
  if (!chips.length) return null;

  const reset: Partial<Filters> = { sale: false, rating: null, min: null, max: null };
  for (const k of ["cat", "brand", "skin", "concern", "finish", "shade", "pref", "size", "avail"] as FacetKey[]) {
    (reset as Record<string, unknown>)[k] = [];
  }
  return (
    <ul className="flex flex-wrap items-center gap-2" aria-label="Active filters">
      {chips.map((c) => (
        <li key={c.key}>
          <button
            type="button"
            onClick={c.clear}
            className="inline-flex min-h-9 items-center gap-2 border border-line bg-white px-3 text-xs transition-colors hover:border-ink"
          >
            {c.label}
            <span aria-hidden="true">×</span>
            <span className="sr-only">Remove filter</span>
          </button>
        </li>
      ))}
      <li>
        <button
          type="button"
          onClick={() => update(reset)}
          className="min-h-9 px-2 text-xs text-taupe-strong underline underline-offset-4 hover:text-ink"
        >
          Clear all
        </button>
      </li>
    </ul>
  );
}
