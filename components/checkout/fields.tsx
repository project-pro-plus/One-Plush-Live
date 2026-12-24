"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "cn";
import { inputClass } from "@/components/auth/fields";

export function SelectField({
  label,
  error,
  className,
  children,
  ...props
}: ComponentProps<"select"> & { label: string; error?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block text-[0.7rem] font-medium tracking-[0.14em] text-ink uppercase">
        {label}
      </label>
      <select
        id={id}
        aria-invalid={!!error || undefined}
        aria-describedby={error ? `${id}-err` : undefined}
        className={inputClass}
        {...props}
      >
        {children}
      </select>
      {error && (
        <p id={`${id}-err`} className="mt-1.5 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** A radio button that looks like a card (delivery, payment, saved address). */
export function ChoiceCard({
  title,
  note,
  aside,
  className,
  ...props
}: Omit<ComponentProps<"input">, "title" | "type"> & { title: ReactNode; note?: ReactNode; aside?: ReactNode }) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-4 border border-line bg-white p-4 text-sm transition-colors hover:border-ink/50 has-checked:border-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-accent",
        props.disabled && "cursor-not-allowed bg-transparent text-taupe-strong hover:border-line",
        className,
      )}
    >
      <input type="radio" className="mt-0.5 size-4 shrink-0 accent-ink" {...props} />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{title}</span>
        {note && <span className="mt-0.5 block text-xs leading-relaxed text-taupe-strong">{note}</span>}
      </span>
      {aside && <span className="shrink-0">{aside}</span>}
    </label>
  );
}

export function Step({
  n,
  title,
  aside,
  children,
}: {
  n: number;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`step-${n}`} className="border-t border-line pt-8">
      <div className="mb-6 flex items-baseline justify-between gap-4">
        <h2 id={`step-${n}`} className="font-serif text-2xl font-light">
          <span className="mr-3 text-brand-accent-text">{n}</span>
          {title}
        </h2>
        {aside && <div className="text-sm">{aside}</div>}
      </div>
      {children}
    </section>
  );
}
