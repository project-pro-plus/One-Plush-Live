"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckboxField, FormAlert, PasswordField, SubmitButton, TextField } from "@/components/auth/fields";
import { useAction } from "@/components/account/use-action";
import { Button } from "@/components/ui/button";
import {
  confirmEmailChangeAction,
  reorderAction,
  requestDeletionAction,
  requestEmailChangeAction,
  updateProfileAction,
} from "@/lib/actions/account";

function Reply({ ok, text }: { ok: boolean; text?: string }) {
  return text ? <FormAlert tone={ok ? "success" : "error"}>{text}</FormAlert> : null;
}

export function ProfileForm({
  initial,
}: {
  initial: { firstName: string; lastName: string; phone: string; marketingOptIn: boolean };
}) {
  const [v, setV] = useState(initial);
  const a = useAction(updateProfileAction);
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        a.run(v);
      }}
    >
      <Reply ok={!!a.result?.ok} text={a.message} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="First name"
          autoComplete="given-name"
          value={v.firstName}
          error={a.fieldError("firstName")}
          onChange={(e) => setV({ ...v, firstName: e.target.value })}
        />
        <TextField
          label="Last name"
          autoComplete="family-name"
          value={v.lastName}
          error={a.fieldError("lastName")}
          onChange={(e) => setV({ ...v, lastName: e.target.value })}
        />
      </div>
      <TextField
        label="Mobile (optional)"
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        placeholder="07X XXX XXXX"
        value={v.phone}
        error={a.fieldError("phone")}
        hint="So we can reach you about an order."
        onChange={(e) => setV({ ...v, phone: e.target.value })}
      />
      <CheckboxField
        label="Email me about new arrivals, offers and The One Plush Circle. You can stop any time."
        checked={v.marketingOptIn}
        onChange={(e) => setV({ ...v, marketingOptIn: e.target.checked })}
      />
      <SubmitButton pending={a.pending} className="sm:w-auto">
        {a.pending ? "Saving…" : "Save"}
      </SubmitButton>
    </form>
  );
}

/** Two steps: password + new address → code sent there → enter the code. */
export function EmailChangeForm({ current }: { current: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const send = useAction(requestEmailChangeAction);
  const confirm = useAction(confirmEmailChangeAction);
  if (confirm.result?.ok) return <FormAlert tone="success">{confirm.result.message}</FormAlert>;
  return sentTo ? (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        confirm.run({ code }, (r) => r.ok && router.refresh());
      }}
    >
      <FormAlert tone="info">We’ve sent a 6-digit code to {sentTo}. It works for 15 minutes.</FormAlert>
      <Reply ok={false} text={confirm.message} />
      <TextField
        label="Code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={code}
        error={confirm.fieldError("code")}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
      />
      <div className="flex flex-wrap gap-3">
        <SubmitButton pending={confirm.pending} className="sm:w-auto">
          {confirm.pending ? "Checking…" : "Confirm new email"}
        </SubmitButton>
        <Button type="button" variant="outline" onClick={() => setSentTo(null)}>
          Use a different email
        </Button>
      </div>
    </form>
  ) : (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        send.run({ email, password }, (r) => {
          if (r.ok) {
            setSentTo(email.trim().toLowerCase());
            setPassword("");
          }
        });
      }}
    >
      <p className="text-sm text-taupe-strong">
        Now: <span className="text-ink">{current}</span>. We’ll send a code to the new address to make sure it’s yours.
      </p>
      <Reply ok={false} text={send.message} />
      <TextField
        label="New email"
        type="email"
        autoComplete="email"
        value={email}
        error={send.fieldError("email")}
        onChange={(e) => setEmail(e.target.value)}
      />
      <PasswordField
        label="Your password"
        autoComplete="current-password"
        value={password}
        error={send.fieldError("password")}
        onChange={(e) => setPassword(e.target.value)}
      />
      <SubmitButton pending={send.pending} className="sm:w-auto">
        {send.pending ? "Sending…" : "Send code"}
      </SubmitButton>
    </form>
  );
}

export function DeletionForm({ requested }: { requested: boolean }) {
  const [password, setPassword] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const a = useAction(requestDeletionAction);
  if (requested || a.result?.ok)
    return (
      <FormAlert tone="info">
        {a.result?.ok ? a.result.message : "We’ve received your request and will delete your account within 30 days."}
      </FormAlert>
    );
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        a.run({ password, confirm: confirmed });
      }}
    >
      <p className="text-sm leading-relaxed text-taupe-strong">
        We’ll delete your account, addresses, wishlist and reviews within 30 days and email you when it’s done. Order
        records are kept only as long as the law requires.
      </p>
      <Reply ok={false} text={a.message} />
      <PasswordField
        label="Your password"
        autoComplete="current-password"
        value={password}
        error={a.fieldError("password")}
        onChange={(e) => setPassword(e.target.value)}
      />
      <CheckboxField
        label="I understand this can’t be undone."
        checked={confirmed}
        error={a.fieldError("confirm")}
        onChange={(e) => setConfirmed(e.target.checked)}
      />
      <Button
        type="submit"
        variant="outline"
        disabled={a.pending}
        className="border-danger text-danger hover:bg-danger hover:text-white"
      >
        {a.pending ? "Sending…" : "Request account deletion"}
      </Button>
    </form>
  );
}

export function ReorderButton({ orderNumber }: { orderNumber: string }) {
  const router = useRouter();
  const a = useAction(reorderAction);
  const r = a.result;
  return (
    <div className="space-y-3">
      <Button
        type="button"
        disabled={a.pending}
        onClick={() => a.run(orderNumber, (x) => x.ok && x.added > 0 && !x.skipped && router.push("/cart"))}
      >
        {a.pending ? "Adding…" : "Buy these again"}
      </Button>
      {r && !r.ok && <FormAlert tone="error">{r.error}</FormAlert>}
      {r?.ok && r.skipped > 0 && (
        <FormAlert tone="info">
          {r.added ? `${r.added} added to your bag. ` : ""}
          {r.skipped} {r.skipped === 1 ? "item isn’t" : "items aren’t"} available right now.{" "}
          {r.added > 0 && (
            <Link href="/cart" className="underline underline-offset-4">
              View bag
            </Link>
          )}
        </FormAlert>
      )}
    </div>
  );
}
