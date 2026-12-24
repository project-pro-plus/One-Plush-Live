import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CodeForm } from "@/components/auth/code-form";
import { CodeSentNote } from "@/components/auth/code-sent";
import { AuthCard } from "@/components/auth/fields";
import { readPendingSession, readSession } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/validation/auth";

export const metadata: Metadata = { title: "Check your email", robots: { index: false } };

async function Gate({ searchParams }: { searchParams: PageProps<"/account/verify">["searchParams"] }) {
  const { next } = await searchParams;
  const path = safeNextPath(Array.isArray(next) ? next[0] : next, "/account");
  const s = await readPendingSession("customer");
  if (!s) redirect((await readSession("customer")) ? path : "/account/login");
  return (
    <>
      <CodeSentNote email={s.user.email} />
      <CodeForm kind="customer" next={path} />
    </>
  );
}

export default function VerifyCodePage({ searchParams }: PageProps<"/account/verify">) {
  return (
    <AuthCard
      eyebrow="One last step"
      title={
        <>
          Check your <em>email</em>
        </>
      }
    >
      <Suspense fallback={<p className="text-sm text-taupe-strong">Loading…</p>}>
        <Gate searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
