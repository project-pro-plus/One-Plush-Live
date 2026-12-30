"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useState,
  useTransition,
  type ComponentProps,
  type ComponentType,
  type ReactNode,
} from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "cn";
import { control } from "@/components/admin/ui-classes";
import { confirmDialog } from "@/components/ui/confirm-dialog";
import type { AdminResult } from "@/lib/admin/types";

/** Runs an admin action, shows its answer, and refreshes the page's data when it worked. */
export function useAdminAction<I, T = undefined>(
  action: (input: I) => Promise<AdminResult<T>>,
  opts: { refresh?: boolean } = {},
) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<AdminResult<T> | null>(null);
  const run = (input: I, then?: (r: AdminResult<T>) => void) =>
    start(async () => {
      let r: AdminResult<T>;
      try {
        r = await action(input);
      } catch (err) {
        if (err && typeof err === "object" && "digest" in err && String(err.digest).startsWith("NEXT_REDIRECT"))
          throw err;
        r = { ok: false, error: "We couldn’t reach the server. Please try again." };
      }
      setResult(r);
      if (r.ok && opts.refresh !== false) router.refresh();
      then?.(r);
    });
  const fieldError = (name: string) => (result && !result.ok ? result.fields?.[name] : undefined);
  return { pending, result, setResult, run, fieldError };
}

export function Notice({ result, success = "Saved." }: { result: AdminResult<unknown> | null; success?: string }) {
  // A success note fades after 4 s; an error stays until the next result.
  const [dismissed, setDismissed] = useState<AdminResult<unknown> | null>(null);
  useEffect(() => {
    if (!result?.ok) return;
    const t = setTimeout(() => setDismissed(result), 4000);
    return () => clearTimeout(t);
  }, [result]);
  const shown = result && result !== dismissed ? result : null;
  if (!shown) return null;
  return (
    <p
      role={shown.ok ? "status" : "alert"}
      className={cn(
        "flex items-start gap-2 border px-3 py-2 text-sm",
        shown.ok ? "border-success/30 bg-success/5 text-success" : "border-danger/30 bg-danger/5 text-danger",
      )}
    >
      {shown.ok ? (
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
      ) : (
        <AlertCircle className="mt-0.5 size-4 shrink-0" />
      )}
      {shown.ok ? (shown.message ?? success) : shown.error}
    </p>
  );
}

type FieldShell = { label: ReactNode; hint?: ReactNode; error?: string; className?: string };

function Shell({ id, label, hint, error, className, children }: FieldShell & { id: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[0.66rem] font-medium tracking-[0.12em] text-ink uppercase">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-taupe-strong">{hint}</p>}
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}

export function Input({
  label,
  hint,
  error,
  className,
  ...props
}: FieldShell & Omit<ComponentProps<"input">, "className">) {
  const id = useId();
  return (
    <Shell id={id} label={label} hint={hint} error={error} className={className}>
      <input id={id} aria-invalid={!!error || undefined} className={control} {...props} />
    </Shell>
  );
}

export function TextArea({
  label,
  hint,
  error,
  className,
  ...props
}: FieldShell & Omit<ComponentProps<"textarea">, "className">) {
  const id = useId();
  return (
    <Shell id={id} label={label} hint={hint} error={error} className={className}>
      <textarea
        id={id}
        aria-invalid={!!error || undefined}
        className={cn(control, "h-auto min-h-24 py-2 leading-relaxed")}
        {...props}
      />
    </Shell>
  );
}

export function Select({
  label,
  hint,
  error,
  className,
  children,
  ...props
}: FieldShell & Omit<ComponentProps<"select">, "className">) {
  const id = useId();
  return (
    <Shell id={id} label={label} hint={hint} error={error} className={className}>
      <select id={id} aria-invalid={!!error || undefined} className={control} {...props}>
        {children}
      </select>
    </Shell>
  );
}

export function Check({
  label,
  className,
  ...props
}: { label: ReactNode; className?: string } & Omit<ComponentProps<"input">, "type" | "className">) {
  return (
    <label className={cn("flex cursor-pointer items-center gap-2.5 text-sm", className)}>
      <input type="checkbox" className="size-4 accent-ink" {...props} />
      {label}
    </label>
  );
}

export function Btn({
  pending,
  variant = "solid",
  className,
  children,
  ...props
}: { pending?: boolean; variant?: "solid" | "outline" | "danger" | "ghost" } & ComponentProps<"button">) {
  return (
    <button
      type="button"
      disabled={pending || props.disabled}
      aria-busy={pending || undefined}
      className={cn(
        "inline-flex h-10 items-center justify-center gap-2 px-4 text-xs font-medium tracking-[0.12em] whitespace-nowrap uppercase transition-colors disabled:opacity-50",
        variant === "solid" && "bg-ink text-cream hover:bg-ink/85",
        variant === "outline" && "border border-ink bg-white hover:bg-ink hover:text-cream",
        variant === "danger" && "border border-danger text-danger hover:bg-danger hover:text-white",
        variant === "ghost" && "text-taupe-strong hover:text-ink",
        className,
      )}
      {...props}
    >
      {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

/** A button that asks before doing something that can’t be undone. */
export function ConfirmBtn({
  question,
  detail,
  confirmLabel,
  tone,
  onConfirm,
  ...props
}: {
  question: string;
  detail?: ReactNode;
  confirmLabel?: string;
  tone?: "default" | "danger";
  onConfirm: () => void;
} & Omit<ComponentProps<typeof Btn>, "onClick">) {
  return (
    <Btn
      {...props}
      onClick={async () => {
        const ok = await confirmDialog({
          title: question,
          message: detail,
          confirmLabel: confirmLabel ?? (typeof props.children === "string" ? props.children : "Confirm"),
          tone: tone ?? (props.variant === "danger" ? "danger" : "default"),
        });
        if (ok) onConfirm();
      }}
    />
  );
}

/**
 * Next keeps the page you left in memory, so a "new" form would open again with what was typed
 * for the last one. The form calls `onCreated` once it has saved a new record, which empties it.
 */
export function freshAfterCreate<P extends { onCreated: () => void }>(Form: ComponentType<P>) {
  return function FreshForm(props: Omit<P, "onCreated">) {
    const [n, setN] = useState(0);
    return <Form key={n} {...({ ...props, onCreated: () => setN((x) => x + 1) } as P)} />;
  };
}

/** One line per item, for lists like benefits and tags. */
export const lines = (v: string) =>
  v
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
