"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import {
  changePasswordAction,
  confirmNewsletterAction,
  forgotPasswordAction,
  loginAction,
  registerAction,
  resendVerificationAction,
  resetPasswordAction,
  revokeSessionAction,
  verifyEmailAction,
} from "@/lib/actions/auth";
import {
  changePasswordSchema,
  emailOnlySchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  type ChangePasswordInput,
  type EmailOnlyInput,
  type LoginInput,
  type RegisterInput,
  type ResetPasswordInput,
} from "@/lib/validation/auth";
import { Button } from "@/components/ui/button";
import { CheckboxField, FormAlert, PasswordField, SubmitButton, TextField } from "@/components/auth/fields";
import { Turnstile } from "@/components/auth/turnstile";
import { useAuthAction } from "@/components/auth/use-auth-action";

/* ───────────────────────────── Sign in ───────────────────────────── */

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [tsKey, setTsKey] = useState(0); // remounting the widget gets a fresh single-use token
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", remember: false, next },
  });
  const { register, handleSubmit, setValue, getValues, formState } = form;
  const { pending, result, run } = useAuthAction(loginAction, form.setError);
  const [resent, setResent] = useState<string | null>(null);
  const resend = useAuthAction(resendVerificationAction);

  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={handleSubmit((data) =>
        run(data, (r) => {
          if (!r.ok) setTsKey((k) => k + 1);
        }),
      )}
    >
      {notice && !result && <FormAlert tone="success">{notice}</FormAlert>}
      {result && !result.ok && (
        <FormAlert tone="error">
          <p>{result.error}</p>
          {result.code === "unverified" && (
            <button
              type="button"
              disabled={resend.pending}
              className="mt-2 text-xs font-medium tracking-[0.12em] text-ink uppercase underline underline-offset-4"
              onClick={() =>
                resend.run({ email: getValues("email") }, (r) => setResent(r.ok ? (r.message ?? "") : (r.error ?? "")))
              }
            >
              {resend.pending ? "Sending…" : "Send a new confirmation link"}
            </button>
          )}
          {result.code === "locked" && (
            <Link
              href="/account/forgot-password"
              className="mt-2 inline-block text-xs font-medium tracking-[0.12em] text-ink uppercase underline underline-offset-4"
            >
              Reset password
            </Link>
          )}
        </FormAlert>
      )}
      {resent && <FormAlert tone="info">{resent}</FormAlert>}

      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        inputMode="email"
        error={formState.errors.email?.message}
        {...register("email")}
      />
      <PasswordField
        label="Password"
        autoComplete="current-password"
        error={formState.errors.password?.message}
        {...register("password")}
      />
      <div className="flex items-center justify-between gap-4">
        <CheckboxField label="Keep me signed in" {...register("remember")} />
        <Link href="/account/forgot-password" className="link-lux shrink-0 text-xs text-taupe-strong">
          Forgot password?
        </Link>
      </div>
      <Turnstile key={tsKey} action="login" onToken={(t) => setValue("turnstileToken", t)} />
      <SubmitButton pending={pending}>{pending ? "Signing in…" : "Sign in"}</SubmitButton>
      <p className="text-center text-sm text-taupe-strong">
        New to ONE PLUSH?{" "}
        <Link href="/account/register" className="link-lux text-ink">
          Create an account
        </Link>
      </p>
    </form>
  );
}

/* ───────────────────────────── Register ───────────────────────────── */

export function RegisterForm() {
  const [tsKey, setTsKey] = useState(0); // remounting the widget gets a fresh single-use token
  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    mode: "onTouched",
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
      newsletter: false,
    },
  });
  const { register, handleSubmit, setValue, formState } = form;
  const { pending, result, run } = useAuthAction(registerAction, form.setError);
  const password = useWatch({ control: form.control, name: "password" }) ?? "";
  const e = formState.errors;

  if (result?.ok) {
    return (
      <div className="space-y-6">
        <div className="grid size-14 place-items-center rounded-full bg-sand text-ink">
          <MailCheck className="size-6 stroke-[1.3]" aria-hidden="true" />
        </div>
        <FormAlert tone="success">{result.message}</FormAlert>
        <p className="text-sm text-taupe-strong">
          Didn’t get it? Check your spam folder, or{" "}
          <Link href="/account/login" className="link-lux text-ink">
            sign in
          </Link>{" "}
          to request a new link.
        </p>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={handleSubmit((data) =>
        run(data, (r) => {
          if (!r.ok) setTsKey((k) => k + 1);
        }),
      )}
    >
      {result && !result.ok && <FormAlert tone="error">{result.error}</FormAlert>}
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="First name"
          autoComplete="given-name"
          error={e.firstName?.message}
          {...register("firstName")}
        />
        <TextField label="Last name" autoComplete="family-name" error={e.lastName?.message} {...register("lastName")} />
      </div>
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        inputMode="email"
        error={e.email?.message}
        {...register("email")}
      />
      <TextField
        label="Mobile number"
        type="tel"
        autoComplete="tel-national"
        inputMode="tel"
        placeholder="07X XXX XXXX"
        hint="For delivery updates from Pronto Lanka."
        error={e.phone?.message}
        {...register("phone")}
      />
      <PasswordField
        label="Password"
        autoComplete="new-password"
        meterValue={password}
        error={e.password?.message}
        {...register("password")}
      />
      <PasswordField
        label="Confirm password"
        autoComplete="new-password"
        error={e.confirmPassword?.message}
        {...register("confirmPassword")}
      />
      <div className="space-y-3 pt-1">
        <CheckboxField
          label={
            <>
              I agree to the{" "}
              <Link href="/terms" className="underline underline-offset-4" target="_blank">
                Terms
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="underline underline-offset-4" target="_blank">
                Privacy Policy
              </Link>
              .
            </>
          }
          error={e.acceptTerms?.message}
          {...register("acceptTerms")}
        />
        <CheckboxField
          label="Send me launches, offers and beauty edits from The One Plush Circle (optional)."
          {...register("newsletter")}
        />
      </div>
      <Turnstile key={tsKey} action="register" onToken={(t) => setValue("turnstileToken", t)} />
      <SubmitButton pending={pending}>{pending ? "Creating account…" : "Create account"}</SubmitButton>
      <p className="text-center text-sm text-taupe-strong">
        Already have an account?{" "}
        <Link href="/account/login" className="link-lux text-ink">
          Sign in
        </Link>
      </p>
    </form>
  );
}

/* ───────────────────────────── Forgot / reset password ───────────────────────────── */

export function ForgotPasswordForm() {
  const [tsKey, setTsKey] = useState(0); // remounting the widget gets a fresh single-use token
  const form = useForm<EmailOnlyInput>({ resolver: zodResolver(emailOnlySchema), defaultValues: { email: "" } });
  const { pending, result, run } = useAuthAction(forgotPasswordAction, form.setError);

  if (result?.ok) return <FormAlert tone="success">{result.message}</FormAlert>;
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={form.handleSubmit((data) => run(data, (r) => !r.ok && setTsKey((k) => k + 1)))}
    >
      {result && !result.ok && <FormAlert tone="error">{result.error}</FormAlert>}
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        inputMode="email"
        error={form.formState.errors.email?.message}
        {...form.register("email")}
      />
      <Turnstile key={tsKey} action="forgot" onToken={(t) => form.setValue("turnstileToken", t)} />
      <SubmitButton pending={pending}>{pending ? "Sending…" : "Send reset link"}</SubmitButton>
      <p className="text-center text-sm">
        <Link href="/account/login" className="link-lux text-taupe-strong">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    mode: "onTouched",
    defaultValues: { token, password: "", confirmPassword: "" },
  });
  const { pending, result, run } = useAuthAction(resetPasswordAction, form.setError);
  const password = useWatch({ control: form.control, name: "password" }) ?? "";
  const e = form.formState.errors;
  return (
    <form noValidate className="space-y-5" onSubmit={form.handleSubmit((data) => run(data))}>
      {result && !result.ok && (
        <FormAlert tone="error">
          {result.error}{" "}
          {result.code === "expired" && (
            <Link href="/account/forgot-password" className="underline underline-offset-4">
              Request a new link
            </Link>
          )}
        </FormAlert>
      )}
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
      <SubmitButton pending={pending}>{pending ? "Saving…" : "Set new password"}</SubmitButton>
    </form>
  );
}

/* ───────────────────────────── Email / newsletter confirmation ───────────────────────────── */

/**
 * Confirmation is a button press (POST), not the page load: email link
 * scanners that pre-open links can't use up the single-use token.
 */
export function ConfirmTokenButton({ token, kind }: { token: string; kind: "email" | "newsletter" }) {
  const action = kind === "email" ? verifyEmailAction : confirmNewsletterAction;
  const { pending, result, run } = useAuthAction(action);
  if (result?.ok) {
    return (
      <div className="space-y-6">
        <FormAlert tone="success">{result.message}</FormAlert>
        {kind === "email" ? (
          <Button asChild className="w-full">
            <Link href="/account/login?verified=1">Sign in</Link>
          </Button>
        ) : (
          <Button asChild variant="outline" className="w-full">
            <Link href="/">Continue shopping</Link>
          </Button>
        )}
      </div>
    );
  }
  return (
    <div className="space-y-5">
      {result && !result.ok && <FormAlert tone="error">{result.error}</FormAlert>}
      <Button className="w-full" disabled={pending} onClick={() => run(token)}>
        {pending ? "Confirming…" : kind === "email" ? "Confirm my email" : "Confirm subscription"}
      </Button>
    </div>
  );
}

/* ───────────────────────────── Account security ───────────────────────────── */

export function ChangePasswordForm() {
  const form = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    mode: "onTouched",
    defaultValues: { currentPassword: "", password: "", confirmPassword: "" },
  });
  const { pending, result, run } = useAuthAction(changePasswordAction, form.setError);
  const password = useWatch({ control: form.control, name: "password" }) ?? "";
  const e = form.formState.errors;
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={form.handleSubmit((data) => run(data, (r) => r.ok && form.reset()))}
    >
      {result && (
        <FormAlert tone={result.ok ? "success" : "error"}>{result.ok ? result.message : result.error}</FormAlert>
      )}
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
      <SubmitButton pending={pending} className="sm:w-auto">
        {pending ? "Saving…" : "Change password"}
      </SubmitButton>
    </form>
  );
}

export function RevokeSessionButton({ sessionId }: { sessionId: string }) {
  const { pending, result, run } = useAuthAction(revokeSessionAction);
  if (result?.ok) return <span className="text-xs text-success">Signed out</span>;
  return (
    <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => run(sessionId)}>
      {pending ? "…" : "Sign out"}
    </Button>
  );
}
