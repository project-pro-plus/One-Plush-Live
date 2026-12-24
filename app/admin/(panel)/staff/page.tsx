import { Suspense } from "react";
import { trusted } from "mongoose";
import { InviteForm, RevokeInvite, StaffRowActions } from "@/components/admin/staff-panels";
import { Badge, PageHeader, PageLoading, Panel, Table, td, when } from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { permissionsFor, ROLE_LABELS, type StaffRole } from "@/lib/auth/rbac";
import { StaffInvite } from "@/models/System";
import { STAFF_ROLES, User } from "@/models/User";

export const metadata = { title: "Staff" };

export default function StaffPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content />
    </Suspense>
  );
}

const PERMISSION_TEXT: Record<string, string> = {
  "orders:view": "see orders",
  "orders:update": "update orders",
  "orders:refund": "record refunds",
  "invoices:print": "print",
  "payments:view": "see payments",
  "products:edit": "edit products",
  "inventory:edit": "change stock",
  "catalog:edit": "brands & categories",
  "promotions:edit": "offers & codes",
  "content:edit": "website content",
  "reviews:moderate": "reviews",
  "customers:view": "see customers",
  "customers:edit": "edit customers",
  "reports:view": "reports",
  "settings:edit": "settings & delivery",
  "staff:manage": "staff",
  "audit:view": "activity log",
};

async function Content() {
  const session = await openPage("staff:manage");
  const [staff, invites] = await Promise.all([
    User.find({ role: trusted({ $in: STAFF_ROLES }) })
      .sort({ role: 1, firstName: 1 })
      .select("firstName lastName email role status lastLoginAt")
      .lean(),
    StaffInvite.find({ acceptedAt: null }).sort({ createdAt: -1 }).lean(),
  ]);
  return (
    <>
      <PageHeader title="Staff" description="Everyone signs in with their password and a code emailed to them." />
      <div className="space-y-6">
        <Panel title="Invite someone">
          <InviteForm />
        </Panel>
        {invites.length > 0 && (
          <Panel title="Waiting to accept">
            <Table head={["Email", "Role", "Expires", ""]}>
              {invites.map((i) => (
                <tr key={String(i._id)}>
                  <td className={td}>{i.email}</td>
                  <td className={td}>{ROLE_LABELS[i.role as StaffRole]}</td>
                  <td className={`${td} text-xs`}>{when(i.expiresAt)}</td>
                  <td className={td}>
                    <RevokeInvite id={String(i._id)} />
                  </td>
                </tr>
              ))}
            </Table>
          </Panel>
        )}
        <Table head={["Name", "Role", "Last sign-in", "Status", ""]}>
          {staff.map((u) => (
            <tr key={String(u._id)} className="align-top">
              <td className={td}>
                <p className="font-medium">
                  {u.firstName} {u.lastName}
                </p>
                <p className="text-xs text-taupe-strong">{u.email}</p>
              </td>
              <td className={td}>{ROLE_LABELS[u.role as StaffRole]}</td>
              <td className={`${td} text-xs`}>{when(u.lastLoginAt)}</td>
              <td className={td}>
                {u.status === "active" ? <Badge tone="good">Active</Badge> : <Badge tone="bad">Off</Badge>}
              </td>
              <td className={td}>
                <StaffRowActions
                  id={String(u._id)}
                  role={u.role as StaffRole}
                  active={u.status === "active"}
                  self={String(u._id) === session.user.id}
                />
              </td>
            </tr>
          ))}
        </Table>
        <Panel title="What each role can do">
          <dl className="grid gap-4 text-sm md:grid-cols-2">
            {(Object.keys(ROLE_LABELS) as StaffRole[]).map((r) => (
              <div key={r}>
                <dt className="font-medium">{ROLE_LABELS[r]}</dt>
                <dd className="text-taupe-strong">
                  {permissionsFor(r)
                    .map((p) => PERMISSION_TEXT[p])
                    .filter(Boolean)
                    .join(", ")}
                </dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
    </>
  );
}
