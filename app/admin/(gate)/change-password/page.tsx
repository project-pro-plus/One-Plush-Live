import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminChangePasswordForm } from "@/components/auth/admin-forms";
import { readSession } from "@/lib/auth/session";

export const metadata = { title: "Change password" };

async function Gate() {
  const s = await readSession("admin");
  if (!s) redirect("/admin/login");
  return (
    <>
      <p className="mt-2 mb-6 text-sm text-taupe-strong">
        {s.user.mustChangePassword
          ? "Please replace the temporary password before continuing."
          : "You’ll stay signed in here; other devices will be signed out."}
      </p>
      <AdminChangePasswordForm />
    </>
  );
}

export default function AdminChangePasswordPage() {
  return (
    <>
      <h1 className="font-sans text-xs font-medium tracking-[0.16em] uppercase">Change password</h1>
      <Suspense fallback={null}>
        <Gate />
      </Suspense>
    </>
  );
}
