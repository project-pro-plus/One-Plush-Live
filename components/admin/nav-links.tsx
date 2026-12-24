"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  Boxes,
  ClipboardList,
  CreditCard,
  FileText,
  LayoutDashboard,
  Package,
  ScrollText,
  Settings,
  ShieldCheck,
  Star,
  Tag,
  Tags,
  Truck,
  Users,
  UserCog,
} from "lucide-react";
import { cn } from "cn";

const ICONS = {
  dashboard: LayoutDashboard,
  orders: ClipboardList,
  payments: CreditCard,
  products: Package,
  inventory: Boxes,
  catalog: Tags,
  promotions: Tag,
  content: FileText,
  reviews: Star,
  customers: Users,
  reports: BarChart3,
  delivery: Truck,
  settings: Settings,
  staff: UserCog,
  audit: ScrollText,
  notifications: Bell,
  password: ShieldCheck,
} as const;
export type NavIcon = keyof typeof ICONS;

export function AdminNavLinks({
  items,
  unread,
}: {
  items: { href: string; label: string; icon: NavIcon }[];
  unread: number;
}) {
  const path = usePathname();
  return (
    <>
      {items.map(({ href, label, icon }) => {
        const Icon = ICONS[icon];
        const active = href === "/admin" ? path === "/admin" : path === href || path.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-3 px-3 py-2.5 text-sm text-ink hover:bg-sand",
              active && "bg-sand font-medium",
            )}
          >
            <Icon className="size-4 stroke-[1.4]" aria-hidden="true" />
            {label}
            {icon === "notifications" && unread > 0 && (
              <span className="ml-auto min-w-5 bg-ink px-1.5 text-center text-[0.65rem] leading-5 text-cream tabular-nums">
                {unread > 99 ? "99+" : unread}
                <span className="sr-only"> unread</span>
              </span>
            )}
          </Link>
        );
      })}
    </>
  );
}
