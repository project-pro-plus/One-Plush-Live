import Link from "next/link";

const TABS = [
  ["/admin/promotions", "Offers"],
  ["/admin/promotions/codes", "Discount codes"],
  ["/admin/promotions/report", "Performance"],
] as const;

export default function PromotionsLayout({ children }: LayoutProps<"/admin/promotions">) {
  return (
    <>
      <nav aria-label="Promotions" className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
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
