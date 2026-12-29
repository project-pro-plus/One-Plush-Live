"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";

const TABS = [
  ["/admin/catalog/brands", "Brands"],
  ["/admin/catalog/categories", "Categories"],
  ["/admin/catalog/attributes", "Filter attributes"],
  ["/admin/catalog/variant-attributes", "Variant attributes"],
  ["/admin/catalog/collections", "Collections"],
] as const;

export function CatalogTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Catalogue" className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
      {TABS.map(([href, label]) => {
        const active = path === href || path.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "shrink-0 border-b-2 border-transparent px-4 py-2.5 text-sm hover:bg-sand",
              active && "border-ink font-medium",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
