import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard, FormAlert } from "@/components/auth/fields";
import { ConfirmTokenButton } from "@/components/auth/customer-forms";

export const metadata: Metadata = {
  title: "Confirm your subscription",
  robots: { index: false },
  referrer: "no-referrer",
};

async function Confirm({ searchParams }: { searchParams: PageProps<"/newsletter/confirm">["searchParams"] }) {
  const { token } = await searchParams;
  if (typeof token !== "string" || token.length < 20) {
    return <FormAlert tone="error">This link is incomplete. Please open the link from your email again.</FormAlert>;
  }
  return <ConfirmTokenButton token={token} kind="newsletter" />;
}

export default function NewsletterConfirmPage({ searchParams }: PageProps<"/newsletter/confirm">) {
  return (
    <AuthCard
      eyebrow="The One Plush Circle"
      title={
        <>
          Confirm your <em>subscription</em>
        </>
      }
    >
      <Suspense fallback={null}>
        <Confirm searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
