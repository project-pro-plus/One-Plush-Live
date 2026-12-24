"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckboxField, FormAlert, PasswordField, SubmitButton } from "@/components/auth/fields";
import { Turnstile } from "@/components/auth/turnstile";
import { useAuthAction } from "@/components/auth/use-auth-action";
import { createAccountFromOrderAction } from "@/lib/actions/checkout";
import { orderAccountSchema, type OrderAccountInput } from "@/lib/validation/checkout";

/** Guests can turn the order they just placed into an account by choosing a password. */
export function OrderAccountForm({ token, email }: { token: string; email: string }) {
  const [tsKey, setTsKey] = useState(0);
  const form = useForm<OrderAccountInput>({
    resolver: zodResolver(orderAccountSchema),
    mode: "onTouched",
    defaultValues: { token, password: "", confirmPassword: "" },
  });
  const { pending, result, run } = useAuthAction(createAccountFromOrderAction, form.setError);
  const password = useWatch({ control: form.control, name: "password" }) ?? "";
  const e = form.formState.errors;

  if (result?.ok) return <FormAlert tone="success">{result.message}</FormAlert>;
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={form.handleSubmit((data) => run(data, (r) => !r.ok && setTsKey((k) => k + 1)))}
    >
      {result && !result.ok && <FormAlert tone="error">{result.error}</FormAlert>}
      {/* Lets password managers save the right username with the new password. */}
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      <PasswordField
        label="Choose a password"
        autoComplete="new-password"
        meterValue={password}
        error={e.password?.message}
        {...form.register("password")}
      />
      <PasswordField
        label="Confirm password"
        autoComplete="new-password"
        error={e.confirmPassword?.message}
        {...form.register("confirmPassword")}
      />
      <CheckboxField
        label={
          <>
            I agree to the{" "}
            <Link href="/terms" target="_blank" className="underline underline-offset-4">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" target="_blank" className="underline underline-offset-4">
              Privacy Policy
            </Link>
            .
          </>
        }
        error={e.acceptTerms?.message}
        {...form.register("acceptTerms")}
      />
      <Turnstile key={tsKey} action="register" onToken={(t) => form.setValue("turnstileToken", t)} />
      <SubmitButton pending={pending}>{pending ? "Creating account…" : "Create account"}</SubmitButton>
    </form>
  );
}
