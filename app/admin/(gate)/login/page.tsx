import { Suspense } from "react";
import { AdminLoginForm } from "@/components/auth/admin-forms";

export const metadata = { title: "Sign in" };

async function Form({ searchParams }: { searchParams: PageProps<"/admin/login">["searchParams"] }) {
  const { signedout, invited } = await searchParams;
  const notice = invited
    ? "Your account is ready. Sign in to continue."
    : signedout
      ? "You’ve been signed out."
      : undefined;
  return <AdminLoginForm notice={notice} />;
}

export default function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <>
      <h1 className="mb-6 font-sans text-xs font-medium tracking-[0.16em] uppercase">Admin sign in</h1>
      <Suspense fallback={<AdminLoginForm />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </>
  );
}
