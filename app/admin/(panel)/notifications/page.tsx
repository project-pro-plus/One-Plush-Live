import { Suspense } from "react";
import Link from "next/link";
import { trusted, Types } from "mongoose";
import { MarkAllRead } from "@/components/admin/mark-read";
import { Badge, Empty, PageHeader, PageLoading, when } from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import type { StaffRole } from "@/lib/auth/rbac";
import { Notification } from "@/models/System";

export const metadata = { title: "Notifications" };

const LABEL = {
  new_order: "Order",
  low_stock: "Stock",
  payment_failed: "Payment",
  new_review: "Review",
  system: "Notice",
} as const;

export default function NotificationsPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const s = await openPage("dashboard:view");
  const me = new Types.ObjectId(s.user.id);
  const list = await Notification.find({ $or: [{ roles: trusted({ $size: 0 }) }, { roles: s.user.role as StaffRole }] })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  return (
    <>
      <PageHeader
        title="Notifications"
        description="The last 100. New orders, low stock, failed payments, reviews and messages."
        actions={<MarkAllRead />}
      />
      {list.length ? (
        <ul className="divide-y divide-line border-y border-line bg-white">
          {list.map((n) => {
            const unread = !(n.readBy ?? []).some((r) => r.equals(me));
            const body = (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={n.type === "payment_failed" || n.type === "low_stock" ? "warn" : "neutral"}>
                    {LABEL[n.type]}
                  </Badge>
                  <span className={unread ? "font-medium" : ""}>{n.title}</span>
                  {unread && <span className="size-2 rounded-full bg-ink" aria-label="Unread" />}
                </div>
                {n.body && <p className="mt-1 text-sm whitespace-pre-line text-taupe-strong">{n.body}</p>}
                <p className="mt-1 text-xs text-taupe-strong">{when(n.createdAt)}</p>
              </>
            );
            return (
              <li key={String(n._id)}>
                {n.href?.startsWith("/admin") ? (
                  <Link href={n.href} className="block px-4 py-3 hover:bg-ivory">
                    {body}
                  </Link>
                ) : (
                  <div className="px-4 py-3">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty>Nothing yet.</Empty>
      )}
    </>
  );
}
