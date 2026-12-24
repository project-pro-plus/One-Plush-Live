import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { JsonLd, breadcrumbLd } from "@/lib/seo/json-ld";
import type { Crumb } from "@/lib/catalog/types";

/** Visible breadcrumb + BreadcrumbList JSON-LD. "Home" is added automatically. */
export function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  const all = [{ name: "Home", href: "/" }, ...items];
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-1 text-xs text-taupe-strong">
        {all.map((c, i) => {
          const last = i === all.length - 1;
          return (
            <li key={c.href} className="flex items-center gap-1">
              {last ? (
                <span aria-current="page" className="text-ink">
                  {c.name}
                </span>
              ) : (
                <>
                  <Link href={c.href} className="hover:text-ink">
                    {c.name}
                  </Link>
                  <ChevronRight className="size-3" aria-hidden="true" />
                </>
              )}
            </li>
          );
        })}
      </ol>
      <JsonLd data={breadcrumbLd(all)} />
    </nav>
  );
}
