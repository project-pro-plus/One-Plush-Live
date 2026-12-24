import type { Metadata } from "next";
import { Suspense } from "react";
import { Monitor } from "lucide-react";
import { requireCustomerPage } from "@/lib/auth/guards";
import { listSessions } from "@/lib/auth/session";
import { logoutEverywhereAction } from "@/lib/actions/auth";
import { ChangePasswordForm, RevokeSessionButton } from "@/components/auth/customer-forms";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Sign-in & security", robots: { index: false } };

const when = (d: Date) =>
  new Intl.DateTimeFormat("en-LK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Colombo" }).format(d);

/** The device list reads the session, so it streams in behind a boundary. */
async function DeviceList() {
  const session = await requireCustomerPage("/account/security");
  const sessions = await listSessions(session.user.id, "customer");
  return (
    <ul className="mt-5 divide-y divide-line border-y border-line">
      {sessions.map((s) => {
        const current = String(s._id) === session.id;
        return (
          <li key={String(s._id)} className="flex items-center gap-4 py-4">
            <Monitor className="size-5 shrink-0 stroke-[1.3] text-taupe-strong" aria-hidden="true" />
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-medium text-ink">
                {s.device ?? "Unknown device"}
                {current && <span className="ml-2 text-xs font-normal text-success">This device</span>}
              </p>
              <p className="text-xs text-taupe-strong">
                Last active {when(s.lastSeenAt)} · IP {s.ip ?? "unknown"}
              </p>
            </div>
            {!current && <RevokeSessionButton sessionId={String(s._id)} />}
          </li>
        );
      })}
    </ul>
  );
}

export default function SecurityPage() {
  return (
    <div className="space-y-14">
      <section aria-labelledby="pw">
        <h1 id="pw" className="display text-4xl">
          Sign-in &amp; <em>security</em>
        </h1>
        <h2 className="mt-8 font-sans text-xs font-medium tracking-[0.16em] uppercase">Change password</h2>
        <p className="mt-2 text-sm text-taupe-strong">
          You’ll stay signed in here; every other device will be signed out.
        </p>
        <div className="mt-6 max-w-md">
          <ChangePasswordForm />
        </div>
      </section>

      <section aria-labelledby="devices">
        <h2 id="devices" className="font-sans text-xs font-medium tracking-[0.16em] uppercase">
          Where you’re signed in
        </h2>
        <Suspense
          fallback={<p className="mt-5 border-y border-line py-4 text-sm text-taupe-strong">Loading your devices…</p>}
        >
          <DeviceList />
        </Suspense>
        <form action={logoutEverywhereAction} className="mt-6">
          <Button type="submit" variant="outline">
            Sign out everywhere
          </Button>
        </form>
      </section>
    </div>
  );
}
