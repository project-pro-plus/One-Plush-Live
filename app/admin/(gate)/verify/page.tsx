import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CodeForm } from "@/components/auth/code-form";
import { CodeSentNote } from "@/components/auth/code-sent";
import { readPendingSession, readSession } from "@/lib/auth/session";

export const metadata = { title: "Two-step verification" };

async function Gate() {
  const s = await readPendingSession("admin");
  if (!s) redirect((await readSession("admin")) ? "/admin" : "/admin/login");
  return (
    <>
      <CodeSentNote email={s.user.email} />
      <CodeForm kind="admin" />
    </>
  );
}

export default function AdminVerifyPage() {
  return (
    <>
      <h1 className="font-sans text-xs font-medium tracking-[0.16em] uppercase">Check your email</h1>
      <Suspense fallback={<p className="mt-2 text-sm text-taupe-strong">Loading…</p>}>
        <Gate />
      </Suspense>
    </>
  );
}
