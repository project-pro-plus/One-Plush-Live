"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { AlertCircle, Check, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { PASSWORD_RULES, passwordStrength } from "@/lib/validation/auth";

export const inputClass =
  "h-12 w-full rounded-[2px] border border-line bg-white px-4 text-[0.95rem] text-ink outline-none transition-colors placeholder:text-taupe focus:border-ink aria-[invalid=true]:border-danger";

type FieldProps = ComponentProps<"input"> & { label: string; error?: string; hint?: ReactNode };

export function TextField({ label, error, hint, id, className, ...props }: FieldProps) {
  const auto = useId();
  const fieldId = id ?? auto;
  const describedBy = [error && `${fieldId}-err`, hint && `${fieldId}-hint`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={fieldId} className="mb-2 block text-[0.7rem] font-medium tracking-[0.14em] text-ink uppercase">
        {label}
      </label>
      <input
        id={fieldId}
        aria-invalid={!!error || undefined}
        aria-describedby={describedBy}
        className={inputClass}
        {...props}
      />
      {hint && !error && (
        <p id={`${fieldId}-hint`} className="mt-1.5 text-xs text-taupe-strong">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${fieldId}-err`} className="mt-1.5 flex gap-1.5 text-xs text-danger">
          <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

/** `meterValue`: pass the live password (RHF `watch`) to show the strength meter and rules. */
export function PasswordField({
  label,
  error,
  id,
  className,
  meterValue,
  ...props
}: FieldProps & { meterValue?: string }) {
  const auto = useId();
  const fieldId = id ?? auto;
  const [visible, setVisible] = useState(false);
  const showRules = meterValue !== undefined;
  return (
    <div className={className}>
      <label htmlFor={fieldId} className="mb-2 block text-[0.7rem] font-medium tracking-[0.14em] text-ink uppercase">
        {label}
      </label>
      <div className="relative">
        <input
          id={fieldId}
          type={visible ? "text" : "password"}
          aria-invalid={!!error || undefined}
          aria-describedby={
            [error && `${fieldId}-err`, showRules && `${fieldId}-rules`].filter(Boolean).join(" ") || undefined
          }
          className={cn(inputClass, "pr-12")}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 grid w-12 place-items-center text-taupe-strong hover:text-ink"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {showRules && <PasswordMeter id={`${fieldId}-rules`} password={meterValue} />}
      {error && (
        <p id={`${fieldId}-err`} className="mt-1.5 flex gap-1.5 text-xs text-danger">
          <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

const STRENGTH = ["Too weak", "Weak", "Fair", "Good", "Strong"];

export function PasswordMeter({ password, id }: { password: string; id?: string }) {
  const score = passwordStrength(password);
  return (
    <div id={id} className="mt-3">
      <div className="flex gap-1" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={cn(
              "h-1 flex-1 transition-colors",
              i < score ? (score <= 1 ? "bg-danger" : score === 2 ? "bg-preorder" : "bg-success") : "bg-line",
            )}
          />
        ))}
      </div>
      <p className="mt-1.5 text-xs text-taupe-strong" aria-live="polite">
        Strength: <span className="font-medium text-ink">{password ? STRENGTH[score] : "—"}</span>
      </p>
      <ul className="mt-2 grid grid-cols-1 gap-1 text-xs sm:grid-cols-2">
        {PASSWORD_RULES.map((r) => {
          const met = r.test(password);
          return (
            <li key={r.id} className={cn("flex items-center gap-1.5", met ? "text-success" : "text-taupe-strong")}>
              <Check className={cn("size-3", met ? "opacity-100" : "opacity-30")} aria-hidden="true" />
              {r.label}
              <span className="sr-only">{met ? " (done)" : " (needed)"}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function CheckboxField({ label, error, id, ...props }: Omit<FieldProps, "label"> & { label: ReactNode }) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <div>
      <label htmlFor={fieldId} className="flex cursor-pointer items-start gap-3 text-sm text-ink">
        <input
          id={fieldId}
          type="checkbox"
          aria-invalid={!!error || undefined}
          className="mt-0.5 size-[1.125rem] shrink-0 accent-ink"
          {...props}
        />
        <span>{label}</span>
      </label>
      {error && <p className="mt-1.5 pl-8 text-xs text-danger">{error}</p>}
    </div>
  );
}

export function FormAlert({ tone, children }: { tone: "error" | "success" | "info"; children: ReactNode }) {
  const Icon = tone === "success" ? CheckCircle2 : AlertCircle;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex gap-3 border px-4 py-3 text-sm",
        tone === "error" && "border-danger/30 bg-danger/5 text-danger",
        tone === "success" && "border-success/30 bg-success/5 text-success",
        tone === "info" && "border-line bg-ivory text-ink",
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function SubmitButton({
  pending,
  children,
  className,
}: {
  pending: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Button type="submit" disabled={pending} aria-busy={pending} className={cn("w-full", className)}>
      {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
      {children}
    </Button>
  );
}

/** Centered card used by every sign-in / account-recovery page. */
export function AuthCard({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="container-lux flex justify-center py-12 sm:py-20">
      <div className="w-full max-w-md">
        <p className="eyebrow text-taupe-strong">{eyebrow}</p>
        <h1 className="display mt-3 text-4xl sm:text-5xl">{title}</h1>
        {intro && <div className="mt-4 text-sm leading-relaxed text-taupe-strong">{intro}</div>}
        <div className="mt-8">{children}</div>
      </div>
    </div>
  );
}
