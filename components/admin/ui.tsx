import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "cn";

/** Admin building blocks that need no browser code. */

export function PageHeader({
  title,
  description,
  actions,
  back,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="text-xs text-taupe-strong underline-offset-4 hover:underline">
            ← {back.label}
          </Link>
        )}
        <h1 className="mt-1 font-serif text-3xl font-light sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-taupe-strong">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({
  title,
  description,
  aside,
  children,
  className,
}: {
  title?: ReactNode;
  description?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("border border-line bg-white", className)}>
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <div>
            <h2 className="font-sans text-[0.7rem] font-medium tracking-[0.16em] uppercase">{title}</h2>
            {description && <p className="mt-1 text-xs text-taupe-strong">{description}</p>}
          </div>
          {aside}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

const TONES = {
  neutral: "bg-sand text-ink",
  good: "bg-success/10 text-success",
  warn: "bg-preorder/10 text-preorder",
  bad: "bg-danger/10 text-danger",
  ink: "bg-ink text-cream",
} as const;
export type Tone = keyof typeof TONES;

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cn("inline-flex items-center px-2 py-0.5 text-[0.68rem] font-medium whitespace-nowrap", TONES[tone])}
    >
      {children}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="border border-dashed border-line bg-white px-5 py-10 text-center text-sm text-taupe-strong">
      {children}
    </p>
  );
}

/** A table that scrolls sideways on phones. */
export function Table({ head, children, className }: { head: ReactNode[]; children: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto border border-line bg-white", className)}>
      <table className="w-full min-w-[40rem] text-left text-sm">
        <thead className="border-b border-line bg-cream/60 text-[0.66rem] tracking-[0.12em] text-taupe-strong uppercase">
          <tr>
            {head.map((h, i) => (
              <th key={i} scope="col" className="px-4 py-3 font-medium whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export const td = "px-4 py-3 align-top";

/** Filters as a plain GET form: works without scripts, and the URL can be shared. */
export function FilterBar({ children, action }: { children: ReactNode; action?: string }) {
  return (
    <form action={action} className="mb-5 flex flex-wrap items-end gap-3" role="search">
      {children}
      <button
        type="submit"
        className="h-10 border border-ink px-4 text-xs font-medium tracking-[0.12em] uppercase hover:bg-ink hover:text-cream"
      >
        Apply
      </button>
    </form>
  );
}

export { control } from "@/components/admin/ui-classes";

export function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-36 text-[0.66rem] font-medium tracking-[0.12em] text-taupe-strong uppercase">
      <span className="mb-1.5 block">{label}</span>
      {children}
    </label>
  );
}

/** Page links that keep the other filters. */
export function Pager({
  page,
  pages,
  params,
  path,
}: {
  page: number;
  pages: number;
  params: Record<string, string | string[] | undefined>;
  path: string;
}) {
  if (pages <= 1) return null;
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (typeof v === "string" && v && k !== "page") q.set(k, v);
    if (p > 1) q.set("page", String(p));
    const s = q.toString();
    return s ? `${path}?${s}` : path;
  };
  const link = "grid h-9 min-w-9 place-items-center border border-line bg-white px-3 text-sm hover:border-ink";
  return (
    <nav aria-label="Pages" className="mt-5 flex items-center justify-between gap-3 text-sm">
      <span className="text-taupe-strong">
        Page {page} of {pages}
      </span>
      <div className="flex gap-2">
        {page > 1 && (
          <Link className={link} href={href(page - 1)}>
            Previous
          </Link>
        )}
        {page < pages && (
          <Link className={link} href={href(page + 1)}>
            Next
          </Link>
        )}
      </div>
    </nav>
  );
}

export function ButtonLink({
  href,
  children,
  variant = "solid",
  download,
}: {
  href: string;
  children: ReactNode;
  variant?: "solid" | "outline";
  download?: boolean;
}) {
  const cls = cn(
    "inline-flex h-10 items-center gap-2 px-4 text-xs font-medium tracking-[0.12em] uppercase",
    variant === "solid" ? "bg-ink text-cream hover:bg-ink/85" : "border border-ink hover:bg-ink hover:text-cream",
  );
  return download ? (
    <a href={href} className={cls} download>
      {children}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {children}
    </Link>
  );
}

export function Stat({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="border border-line bg-white p-5">
      <p className="text-[0.66rem] tracking-[0.12em] text-taupe-strong uppercase">{label}</p>
      <p className="mt-2 font-serif text-3xl font-light tabular-nums">{value}</p>
      {note && <p className="mt-1 text-xs text-taupe-strong">{note}</p>}
    </div>
  );
}

/** Reads a whole-number page from the URL. */
export const pageOf = (v: string | string[] | undefined) => Math.max(1, Math.min(10_000, Number(v) || 1));
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
export const when = (d: Date | string | null | undefined) =>
  d
    ? new Intl.DateTimeFormat("en-LK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Colombo" }).format(
        new Date(d),
      )
    : "—";

/** Shown while an admin page loads (the sidebar stays usable). */
export function PageLoading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="space-y-6">
      <div className="h-10 w-64 max-w-full animate-pulse bg-sand" />
      <div className="h-24 animate-pulse bg-sand/70" />
      <div className="h-64 animate-pulse bg-sand/50" />
    </div>
  );
}
