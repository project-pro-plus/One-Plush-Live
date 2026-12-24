import { Suspense } from "react";
import { AcceptInviteForm } from "@/components/auth/invite-form";

export const metadata = { title: "Accept invitation", referrer: "no-referrer" };

async function Form({ searchParams }: PageProps<"/admin/invite">) {
  const raw = (await searchParams).token;
  const token = typeof raw === "string" && /^[A-Za-z0-9_-]{20,100}$/.test(raw) ? raw : "";
  return token ? (
    <AcceptInviteForm token={token} />
  ) : (
    <p className="text-sm text-danger">This invitation link is incomplete. Open it again from the email.</p>
  );
}

export default function InvitePage(props: PageProps<"/admin/invite">) {
  return (
    <>
      <h1 className="font-sans text-xs font-medium tracking-[0.16em] uppercase">Join the ONE PLUSH admin</h1>
      <p className="mt-2 mb-6 text-sm text-taupe-strong">
        Choose your name and a password. You’ll then sign in with a code sent to your email.
      </p>
      <Suspense fallback={null}>
        <Form {...props} />
      </Suspense>
    </>
  );
}
