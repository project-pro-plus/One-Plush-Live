"use client";

import { createContext, use, useTransition, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "cn";
import { toSearchParams, type Filters } from "@/lib/catalog/filters";

type Ctx = {
  filters: Filters;
  q?: string;
  pending: boolean;
  /** Applies a change; any refinement change resets to page 1. */
  update: (change: Partial<Filters>, opts?: { keepPage?: boolean }) => void;
  hrefFor: (change: Partial<Filters>) => string;
};

const ListingContext = createContext<Ctx | null>(null);

export function useListing(): Ctx {
  const ctx = use(ListingContext);
  if (!ctx) throw new Error("useListing must be used inside <ListingProvider>");
  return ctx;
}

/**
 * Filter state lives in the URL (shareable, back-button friendly, crawlable).
 * Changes navigate inside a transition: the current grid stays visible (dimmed)
 * until the new results arrive, instead of flashing a loading state.
 */
export function ListingProvider({ filters, q, children }: { filters: Filters; q?: string; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  const hrefFor = (change: Partial<Filters>) => {
    const next = { ...filters, ...change };
    const qs = toSearchParams(next, { q, hasQuery: !!q }).toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };

  const update: Ctx["update"] = (change, opts) => {
    const href = hrefFor({ ...change, ...(opts?.keepPage ? {} : { page: 1 }) });
    startTransition(() => router.push(href, { scroll: false }));
  };

  return <ListingContext value={{ filters, q, pending, update, hrefFor }}>{children}</ListingContext>;
}

/** Dims the results while a filter change is loading. */
export function PendingArea({ children, className }: { children: ReactNode; className?: string }) {
  const { pending } = useListing();
  return (
    <div
      aria-busy={pending}
      className={cn("transition-opacity duration-300", pending && "pointer-events-none opacity-50", className)}
    >
      {children}
    </div>
  );
}
