import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/fields";
import { LoginForm } from "@/components/auth/customer-forms";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

const NOTICES: Record<string, string> = {
  verified: "Your email is confirmed. Please sign in.",
  reset: "Your password has been changed. Please sign in with the new one.",
  signedout: "You’ve been signed out.",
  all: "You’ve been signed out on every device.",
};

async function Form({ searchParams }: { searchParams: PageProps<"/account/login">["searchParams"] }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const notice = one(sp.verified)
    ? NOTICES.verified
    : one(sp.reset)
      ? NOTICES.reset
      : one(sp.signedout) === "all"
        ? NOTICES.all
        : one(sp.signedout)
          ? NOTICES.signedout
          : undefined;
  return <LoginForm next={one(sp.next)} notice={notice} />;
}

export default function LoginPage({ searchParams }: PageProps<"/account/login">) {
  return (
    <AuthCard
      eyebrow="My account"
      title={
        <>
          Welcome <em>back</em>
        </>
      }
      intro="Sign in to track orders, save your wishlist and check out faster."
    >
      <Suspense fallback={<LoginForm />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
