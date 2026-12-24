import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/fields";
import { ForgotPasswordForm } from "@/components/auth/customer-forms";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      eyebrow="My account"
      title="Forgot your password?"
      intro="Enter your email and we’ll send you a link to choose a new one."
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
