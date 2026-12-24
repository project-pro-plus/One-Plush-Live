import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthCard, FormAlert } from "@/components/auth/fields";
import { ConfirmTokenButton } from "@/components/auth/customer-forms";

export const metadata: Metadata = { title: "Confirm your email", robots: { index: false }, referrer: "no-referrer" };

async function Confirm({ searchParams }: { searchParams: PageProps<"/verify-email">["searchParams"] }) {
  const { token } = await searchParams;
  if (typeof token !== "string" || token.length < 20) {
    return (
      <FormAlert tone="error">
        This link is incomplete. Please open the link from your email again, or{" "}
        <Link href="/account/login" className="underline underline-offset-4">
          sign in
        </Link>{" "}
        to get a new one.
      </FormAlert>
    );
  }
  return <ConfirmTokenButton token={token} kind="email" />;
}

export default function VerifyEmailPage({ searchParams }: PageProps<"/verify-email">) {
  return (
    <AuthCard
      eyebrow="My account"
      title={
        <>
          Confirm your <em>email</em>
        </>
      }
      intro="One last step to activate your ONE PLUSH account."
    >
      <Suspense fallback={null}>
        <Confirm searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
