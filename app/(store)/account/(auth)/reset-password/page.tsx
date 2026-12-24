import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthCard, FormAlert } from "@/components/auth/fields";
import { ResetPasswordForm } from "@/components/auth/customer-forms";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };

async function Form({ searchParams }: { searchParams: PageProps<"/account/reset-password">["searchParams"] }) {
  const { token } = await searchParams;
  if (typeof token !== "string" || token.length < 20) {
    return (
      <FormAlert tone="error">
        This reset link is incomplete.{" "}
        <Link href="/account/forgot-password" className="underline underline-offset-4">
          Request a new one
        </Link>
        .
      </FormAlert>
    );
  }
  return <ResetPasswordForm token={token} />;
}

export default function ResetPasswordPage({ searchParams }: PageProps<"/account/reset-password">) {
  return (
    <AuthCard
      eyebrow="My account"
      title="Choose a new password"
      intro="You’ll be signed out on all devices once it’s changed."
    >
      <Suspense fallback={null}>
        <Form searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
