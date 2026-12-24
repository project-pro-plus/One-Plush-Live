import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/fields";
import { RegisterForm } from "@/components/auth/customer-forms";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

export default function RegisterPage() {
  return (
    <AuthCard
      eyebrow="My account"
      title={
        <>
          Create your <em>account</em>
        </>
      }
      intro="Save your favourites, track deliveries and check out in seconds. We’ll email you a link to confirm your address."
    >
      <RegisterForm />
    </AuthCard>
  );
}
