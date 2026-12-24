import Link from "next/link";
import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { trusted } from "mongoose";
import { AdminNavLinks, type NavIcon } from "@/components/admin/nav-links";
import { connectDb } from "@/lib/db/connect";
import { lkMidnight } from "@/lib/admin/stats";
import { Notification } from "@/models/System";
import { Logo } from "@/components/brand/logo";
import { adminLogoutAction } from "@/lib/actions/admin-auth";
import { requireAdminPage } from "@/lib/auth/guards";
import { ROLE_LABELS, can, isStaffRole, type Permission } from "@/lib/auth/rbac";

/** Signed-in staff identity in the top bar (streams in; every page also checks the session itself). */
async function StaffBadge() {
  const s = await requireAdminPage();
  const role = isStaffRole(s.user.role) ? ROLE_LABELS[s.user.role] : s.user.role;
  return (
    <div className="flex items-center gap-3">
      <div className="hidden text-right text-xs leading-tight sm:block">
        <p className="font-medium text-ink">
          {s.user.firstName} {s.user.lastName}
        </p>
        <p className="text-taupe-strong">{role}</p>
      </div>
      <form action={adminLogoutAction}>
        <button
          type="submit"
          className="grid size-10 place-items-center border border-line bg-white hover:border-ink"
          aria-label="Sign out"
        >
          <LogOut className="size-4" />
        </button>
      </form>
    </div>
  );
}

const NAV: { href: string; label: string; icon: NavIcon; needs?: Permission }[] = [
  { href: "/admin", label: "Dashboard", icon: "dashboard", needs: "dashboard:view" },
  { href: "/admin/orders", label: "Orders", icon: "orders", needs: "orders:view" },
  { href: "/admin/payments", label: "Payments", icon: "payments", needs: "payments:view" },
  { href: "/admin/products", label: "Products", icon: "products", needs: "products:view" },
  { href: "/admin/inventory", label: "Inventory", icon: "inventory", needs: "inventory:edit" },
  { href: "/admin/catalog", label: "Brands & categories", icon: "catalog", needs: "catalog:edit" },
  { href: "/admin/promotions", label: "Promotions", icon: "promotions", needs: "promotions:edit" },
  { href: "/admin/content", label: "Content", icon: "content", needs: "content:edit" },
  { href: "/admin/reviews", label: "Reviews", icon: "reviews", needs: "reviews:moderate" },
  { href: "/admin/customers", label: "Customers", icon: "customers", needs: "customers:view" },
  { href: "/admin/reports", label: "Reports", icon: "reports", needs: "reports:view" },
  { href: "/admin/delivery", label: "Delivery rates", icon: "delivery", needs: "settings:edit" },
  { href: "/admin/settings", label: "Settings", icon: "settings", needs: "settings:edit" },
  { href: "/admin/staff", label: "Staff", icon: "staff", needs: "staff:manage" },
  { href: "/admin/audit", label: "Activity log", icon: "audit", needs: "audit:view" },
  { href: "/admin/notifications", label: "Notifications", icon: "notifications" },
  { href: "/admin/change-password", label: "My password", icon: "password" },
];

/** Only the sections this staff member's role can open. */
async function AdminNav() {
  const s = await requireAdminPage();
  const role = isStaffRole(s.user.role) ? s.user.role : null;
  const items = NAV.filter((n) => !n.needs || (role && can(role, n.needs))).map(({ needs, ...n }) => (void needs, n));
  await connectDb();
  const unread = role
    ? await Notification.countDocuments({
        readBy: trusted({ $ne: s.user.id }),
        $or: [{ roles: trusted({ $size: 0 }) }, { roles: role }],
        createdAt: trusted({ $gte: lkMidnight(30) }),
      })
    : 0;
  return <AdminNavLinks items={items} unread={unread} />;
}

export default function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="lg:grid lg:min-h-svh lg:grid-cols-[15rem_1fr] print:block">
      <aside className="border-b border-line bg-white lg:border-r lg:border-b-0 print:hidden">
        <div className="flex h-16 items-center justify-between px-5 lg:h-20">
          <Link href="/admin" aria-label="ONE PLUSH admin home">
            <Logo tone="dark" eager className="h-8 w-auto" />
          </Link>
          <div className="lg:hidden">
            <Suspense fallback={null}>
              <StaffBadge />
            </Suspense>
          </div>
        </div>
        <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:pb-0">
          <Suspense fallback={<div className="h-96" />}>
            <AdminNav />
          </Suspense>
        </nav>
      </aside>
      <div className="min-w-0">
        <header className="hidden h-20 items-center justify-end border-b border-line bg-white px-8 lg:flex print:hidden">
          <Suspense fallback={null}>
            <StaffBadge />
          </Suspense>
        </header>
        <main className="p-5 sm:p-8">
          <Suspense fallback={<p className="text-sm text-taupe-strong">Loading…</p>}>{children}</Suspense>
        </main>
      </div>
    </div>
  );
}
