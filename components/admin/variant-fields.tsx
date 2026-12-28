"use client";

import { useId } from "react";
import { Input } from "@/components/admin/form";
import { control } from "@/components/admin/ui-classes";

/** Choices from Catalogue → Attributes. Anything else can still be typed. */
export type SizeOption = string;
export type ColorOption = { name: string; hex: string };

export function SizeField({
  value,
  onChange,
  options,
  placeholder = "50 ml",
  error,
}: {
  value: string;
  onChange: (v: string) => void;
  options: SizeOption[];
  placeholder?: string;
  error?: string;
}) {
  const list = useId();
  return (
    <div>
      <Input
        label="Size"
        list={list}
        placeholder={placeholder}
        value={value}
        error={error}
        onChange={(e) => onChange(e.target.value)}
      />
      <datalist id={list}>
        {options.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
    </div>
  );
}

/** Color name with its swatch. Choosing a known name fills in the swatch. */
export function ColorField({
  name,
  hex,
  onChange,
  options,
  inherited,
  error,
}: {
  name: string;
  hex: string;
  onChange: (v: { colorName: string; colorHex: string }) => void;
  options: ColorOption[];
  /** The product's color, shown while this one is empty. */
  inherited?: { name: string; hex: string };
  error?: string;
}) {
  const id = useId();
  return (
    <div className="sm:col-span-2">
      <label htmlFor={id} className="mb-1.5 block text-[0.66rem] font-medium tracking-[0.12em] uppercase">
        Color
      </label>
      <div className="flex gap-2">
        <input
          type="color"
          aria-label="Pick the color"
          value={/^#[0-9a-f]{6}$/i.test(hex) ? hex : (!name && inherited?.hex) || "#ffffff"}
          onChange={(e) => onChange({ colorName: name || inherited?.name || "", colorHex: e.target.value })}
          className="h-10 w-11 shrink-0 border border-line bg-white"
        />
        <input
          id={id}
          list={`${id}-list`}
          className={control}
          placeholder={inherited ? inherited.name || "None" : "Berry"}
          value={name}
          aria-invalid={!!error || undefined}
          onChange={(e) => {
            const colorName = e.target.value;
            const known = options.find((o) => o.name.toLowerCase() === colorName.trim().toLowerCase());
            onChange({ colorName, colorHex: colorName.trim() ? (known?.hex ?? hex) : "" });
          }}
        />
        <datalist id={`${id}-list`}>
          {options.map((o) => (
            <option key={o.name} value={o.name} />
          ))}
        </datalist>
      </div>
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}
