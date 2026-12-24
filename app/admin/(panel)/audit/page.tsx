import { Suspense } from "react";
import {
  Empty,
  FilterBar,
  FilterField,
  PageHeader,
  PageLoading,
  Pager,
  Table,
  control,
  one,
  pageOf,
  td,
  when,
} from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { AuditLog, SecurityEvent } from "@/models/System";
import { trusted } from "mongoose";

export const metadata = { title: "Activity log" };

export default function AuditPage(props: PageProps<"/admin/audit">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content {...props} />
    </Suspense>
  );
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Who changed what (admin actions) and sign-in events. Read-only: nothing here can be edited or deleted. */
async function Content({ searchParams }: PageProps<"/admin/audit">) {
  await openPage("audit:view");
  const sp = await searchParams;
  const view = one(sp.view) === "security" ? "security" : "admin";
  const q = one(sp.q).trim().slice(0, 80);
  const page = pageOf(sp.page);
  const per = 50;
  const re = q ? trusted(new RegExp(escape(q), "i")) : null;
  if (view === "security") {
    const filter = re ? { $or: [{ email: re }, { type: re }, { ip: re }] } : {};
    const [list, total] = await Promise.all([
      SecurityEvent.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * per)
        .limit(per)
        .lean(),
      SecurityEvent.countDocuments(filter),
    ]);
    return (
      <>
        <Header view={view} q={q} />
        {list.length ? (
          <Table head={["When", "Event", "Email", "IP", "Device"]}>
            {list.map((e) => (
              <tr key={String(e._id)}>
                <td className={`${td} text-xs whitespace-nowrap`}>{when(e.createdAt)}</td>
                <td className={td}>{e.type.replace(/_/g, " ")}</td>
                <td className={td}>{e.email ?? "—"}</td>
                <td className={`${td} text-xs`}>{e.ip}</td>
                <td className={`${td} max-w-xs truncate text-xs`} title={e.userAgent ?? ""}>
                  {e.userAgent ?? "—"}
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>Nothing found.</Empty>
        )}
        <Pager page={page} pages={Math.ceil(total / per)} params={sp} path="/admin/audit" />
      </>
    );
  }
  const filter = re ? { $or: [{ actorEmail: re }, { action: re }, { "entity.label": re }] } : {};
  const [list, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * per)
      .limit(per)
      .select("-before -after")
      .lean(),
    AuditLog.countDocuments(filter),
  ]);
  return (
    <>
      <Header view={view} q={q} />
      {list.length ? (
        <Table head={["When", "Who", "What", "Item", "IP"]}>
          {list.map((e) => (
            <tr key={String(e._id)}>
              <td className={`${td} text-xs whitespace-nowrap`}>{when(e.createdAt)}</td>
              <td className={td}>{e.actorEmail}</td>
              <td className={td}>{e.action}</td>
              <td className={`${td} text-sm`}>{[e.entity?.type, e.entity?.label].filter(Boolean).join(": ") || "—"}</td>
              <td className={`${td} text-xs`}>{e.ip}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty>Nothing found.</Empty>
      )}
      <Pager page={page} pages={Math.ceil(total / per)} params={sp} path="/admin/audit" />
    </>
  );
}

function Header({ view, q }: { view: string; q: string }) {
  return (
    <>
      <PageHeader
        title="Activity log"
        description="Every change made in the admin, and every sign-in. Kept read-only."
      />
      <FilterBar>
        <FilterField label="Show">
          <select name="view" defaultValue={view} className={control}>
            <option value="admin">Admin changes</option>
            <option value="security">Sign-ins & security</option>
          </select>
        </FilterField>
        <FilterField label="Search">
          <input name="q" defaultValue={q} placeholder="Email, action or item" className={control} />
        </FilterField>
      </FilterBar>
    </>
  );
}
