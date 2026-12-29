"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "cn";
import { control } from "@/components/admin/ui-classes";

/** Choices from Catalogue → Attributes. Anything else can still be typed. */
export type SizeOption = string;
export type ColorOption = { name: string; hex: string };

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** A text box with a list of choices under it, as wide as the whole field. */
function ComboField({
  label,
  value,
  onChange,
  options,
  placeholder,
  error,
  before,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; hex?: string }[];
  placeholder?: string;
  error?: string;
  /** Sits left of the text box, inside the width of the list. */
  before?: ReactNode;
  className?: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // Every choice shows when the list opens; typing narrows it.
  const [typed, setTyped] = useState(false);
  const q = value.trim().toLowerCase();
  const shown = typed && q ? options.filter((o) => o.value.toLowerCase().includes(q)) : options;
  const visible = open && shown.length > 0;

  const show = () => {
    if (open) return;
    setTyped(false);
    setActive(options.findIndex((o) => same(o.value, value)));
    setOpen(true);
  };
  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };
  const move = (to: number) => {
    setActive(to);
    document.getElementById(`${id}-${to}`)?.scrollIntoView({ block: "nearest" });
  };

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[0.66rem] font-medium tracking-[0.12em] uppercase">
        {label}
      </label>
      <div className="relative flex gap-2">
        {before}
        <div className="relative min-w-0 flex-1">
          <input
            ref={input}
            id={id}
            role="combobox"
            autoComplete="off"
            aria-expanded={visible}
            aria-controls={`${id}-list`}
            aria-autocomplete="list"
            aria-activedescendant={visible && active >= 0 ? `${id}-${active}` : undefined}
            aria-invalid={!!error || undefined}
            className={cn(control, "pr-9")}
            placeholder={placeholder}
            value={value}
            onClick={show}
            onBlur={() => setOpen(false)}
            onChange={(e) => {
              setTyped(true);
              setActive(-1);
              setOpen(true);
              onChange(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                if (!visible) return show();
                const step = e.key === "ArrowDown" ? 1 : -1;
                move(active < 0 && step < 0 ? shown.length - 1 : (active + step + shown.length) % shown.length);
              } else if (e.key === "Enter" && visible && active >= 0) {
                e.preventDefault();
                pick(shown[active].value);
              } else if (e.key === "Escape" && open) {
                e.preventDefault();
                setOpen(false);
              }
            }}
          />
          <button
            type="button"
            tabIndex={-1}
            aria-label={`Show ${label.toLowerCase()} choices`}
            className="absolute inset-y-0 right-0 grid w-9 place-items-center text-taupe-strong"
            // Keeps the cursor in the text box, so the list isn't closed by its blur.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              input.current?.focus();
              if (open) setOpen(false);
              else show();
            }}
          >
            <ChevronDown className={cn("size-4 transition-transform", visible && "rotate-180")} />
          </button>
        </div>
        {visible && (
          <ul
            id={`${id}-list`}
            role="listbox"
            aria-label={label}
            className="absolute inset-x-0 top-full z-20 mt-1 max-h-60 [scrollbar-width:thin] overflow-y-auto rounded-[2px] border border-line bg-white p-1 shadow-[0_12px_32px_-12px_rgb(26_23_21/0.25)]"
            onMouseDown={(e) => e.preventDefault()}
          >
            {shown.map((o, i) => (
              <li
                key={o.value}
                id={`${id}-${i}`}
                role="option"
                aria-selected={same(o.value, value)}
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-[2px] px-2.5 py-2 text-sm",
                  i === active && "bg-sand",
                  same(o.value, value) && "font-medium",
                )}
                onMouseMove={() => i !== active && setActive(i)}
                onClick={() => pick(o.value)}
              >
                {o.hex !== undefined && (
                  <span
                    aria-hidden="true"
                    className="size-4 shrink-0 rounded-full border border-line"
                    style={{ background: o.hex || "#fff" }}
                  />
                )}
                <span className="min-w-0 flex-1 break-words">{o.value}</span>
                {same(o.value, value) && <Check className="size-3.5 shrink-0 text-champagne-deep" />}
              </li>
            ))}
          </ul>
        )}
      </div>
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}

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
  return (
    <ComboField
      label="Size"
      placeholder={placeholder}
      value={value}
      error={error}
      options={options.map((o) => ({ value: o }))}
      onChange={onChange}
    />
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
  return (
    <ComboField
      className="sm:col-span-2"
      label="Color"
      placeholder={inherited ? inherited.name || "None" : "Berry"}
      value={name}
      error={error}
      options={options.map((o) => ({ value: o.name, hex: o.hex }))}
      onChange={(colorName) => {
        const known = options.find((o) => same(o.name, colorName));
        onChange({ colorName, colorHex: colorName.trim() ? (known?.hex ?? hex) : "" });
      }}
      before={
        <input
          type="color"
          aria-label="Pick the color"
          value={/^#[0-9a-f]{6}$/i.test(hex) ? hex : (!name && inherited?.hex) || "#ffffff"}
          onChange={(e) => onChange({ colorName: name || inherited?.name || "", colorHex: e.target.value })}
          className="h-10 w-11 shrink-0 border border-line bg-white"
        />
      }
    />
  );
}
