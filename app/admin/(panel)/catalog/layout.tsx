import Link from "next/link";

const TABS = [
  ["/admin/catalog/brands", "Brands"],
  ["/admin/catalog/categories", "Categories"],
  ["/admin/catalog/attributes", "Attributes"],
  ["/admin/catalog/collections", "Collections"],
] as const;

export default function CatalogLayout({ children }: LayoutProps<"/admin/catalog">) {
  return (
    <>
      <nav aria-label="Catalogue" className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map(([href, label]) => (
          <Link key={href} href={href} className="shrink-0 px-4 py-2.5 text-sm hover:bg-sand">
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </>
  );
}
