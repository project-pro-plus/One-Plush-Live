"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { adminResendCodeAction, adminVerifyAction } from "@/lib/actions/admin-auth";
import { resendCodeAction, verifyCodeAction } from "@/lib/actions/auth";
import { FormAlert, SubmitButton, TextField } from "@/components/auth/fields";
import { useAuthAction } from "@/components/auth/use-auth-action";
import { signInCodeSchema, type SignInCodeInput } from "@/lib/validation/auth";

const RESEND_AFTER = 60; // seconds

/** Step two of signing in, for customers and staff: the 6-digit code from the email. */
export function CodeForm({ kind, next }: { kind: "customer" | "admin"; next?: string }) {
  const form = useForm<SignInCodeInput>({ resolver: zodResolver(signInCodeSchema), defaultValues: { code: "", next } });
  const verify = useAuthAction(kind === "admin" ? adminVerifyAction : verifyCodeAction, form.setError);
  const resend = useAuthAction(kind === "admin" ? adminResendCodeAction : resendCodeAction);
  const [wait, setWait] = useState(RESEND_AFTER);
  useEffect(() => {
    const t = setInterval(() => setWait((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  // Next keeps visited pages alive in the background: leave nothing of this sign-in for the next one.
  const { reset } = form;
  const { setResult: setVerifyResult } = verify;
  const { setResult: setResendResult } = resend;
  useEffect(
    () => () => {
      reset({ code: "", next });
      setWait(RESEND_AFTER);
      setVerifyResult(null);
      setResendResult(null);
    },
    [reset, next, setVerifyResult, setResendResult],
  );
  const failed = verify.result?.ok === false && !form.formState.errors.code ? verify.result.error : null;
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={form.handleSubmit((d) => {
        resend.setResult(null);
        verify.run(d);
      })}
    >
      {failed && <FormAlert tone="error">{failed}</FormAlert>}
      {resend.result && (
        <FormAlert tone={resend.result.ok ? "success" : "error"}>
          {resend.result.ok ? resend.result.message : resend.result.error}
        </FormAlert>
      )}
      <TextField
        label="6-digit code"
        placeholder="000000"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        autoFocus
        className="[&_input]:text-center [&_input]:font-mono [&_input]:text-xl [&_input]:tracking-[0.35em]"
        error={form.formState.errors.code?.message}
        {...form.register("code")}
      />
      <SubmitButton pending={verify.pending}>{verify.pending ? "Verifying…" : "Verify"}</SubmitButton>
      <button
        type="button"
        disabled={wait > 0 || resend.pending}
        onClick={() => {
          form.reset({ code: "", next });
          verify.setResult(null);
          resend.run(undefined, (r) => r.ok && setWait(RESEND_AFTER));
        }}
        className="mx-auto block min-h-11 text-xs text-taupe-strong underline underline-offset-4 disabled:no-underline"
      >
        {resend.pending ? "Sending…" : wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"}
      </button>
    </form>
  );
}
