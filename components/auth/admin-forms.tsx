"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { adminChangePasswordAction, adminLoginAction } from "@/lib/actions/admin-auth";
import { changePasswordSchema, loginSchema, type ChangePasswordInput, type LoginInput } from "@/lib/validation/auth";
import { FormAlert, PasswordField, SubmitButton, TextField } from "@/components/auth/fields";
import { Turnstile } from "@/components/auth/turnstile";
import { useAuthAction } from "@/components/auth/use-auth-action";

export function AdminLoginForm({ notice }: { notice?: string }) {
  const [tsKey, setTsKey] = useState(0); // remounting the widget gets a fresh single-use token
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", remember: false },
  });
  const { pending, result, run } = useAuthAction(adminLoginAction, form.setError);
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={form.handleSubmit((d) => run(d, (r) => !r.ok && setTsKey((k) => k + 1)))}
    >
      {notice && !result && <FormAlert tone="success">{notice}</FormAlert>}
      {result && !result.ok && <FormAlert tone="error">{result.error}</FormAlert>}
      <TextField
        label="Staff email"
        type="email"
        autoComplete="username"
        error={form.formState.errors.email?.message}
        {...form.register("email")}
      />
      <PasswordField
        label="Password"
        autoComplete="current-password"
        error={form.formState.errors.password?.message}
        {...form.register("password")}
      />
      <Turnstile key={tsKey} action="admin-login" onToken={(t) => form.setValue("turnstileToken", t)} />
      <SubmitButton pending={pending}>{pending ? "Checking…" : "Continue"}</SubmitButton>
    </form>
  );
}

export function AdminChangePasswordForm() {
  const form = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    mode: "onTouched",
    defaultValues: { currentPassword: "", password: "", confirmPassword: "" },
  });
  const { pending, result, run } = useAuthAction(adminChangePasswordAction, form.setError);
  const password = useWatch({ control: form.control, name: "password" }) ?? "";
  const e = form.formState.errors;
  return (
    <form noValidate className="space-y-5" onSubmit={form.handleSubmit((d) => run(d))}>
      {result && !result.ok && <FormAlert tone="error">{result.error}</FormAlert>}
      <PasswordField
        label="Current password"
        autoComplete="current-password"
        error={e.currentPassword?.message}
        {...form.register("currentPassword")}
      />
      <PasswordField
        label="New password"
        autoComplete="new-password"
        meterValue={password}
        error={e.password?.message}
        {...form.register("password")}
      />
      <PasswordField
        label="Confirm new password"
        autoComplete="new-password"
        error={e.confirmPassword?.message}
        {...form.register("confirmPassword")}
      />
      <SubmitButton pending={pending}>{pending ? "Saving…" : "Save new password"}</SubmitButton>
    </form>
  );
}
