import Link from "next/link";

const TABS = [
  ["/admin/content/home", "Home page"],
  ["/admin/content/banners", "Banners & pop-ups"],
  ["/admin/content/navigation", "Menus"],
  ["/admin/content/pages", "Pages"],
  ["/admin/content/journal", "Journal"],
] as const;

export default function ContentLayout({ children }: LayoutProps<"/admin/content">) {
  return (
    <>
      <nav aria-label="Content" className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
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
