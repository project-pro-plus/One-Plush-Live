"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormAlert, PasswordField, SubmitButton, TextField } from "@/components/auth/fields";
import { useAction } from "@/components/account/use-action";
import { acceptInviteAction } from "@/lib/actions/staff-invite";

export function AcceptInviteForm({ token }: { token: string }) {
  const router = useRouter();
  const [v, setV] = useState({ firstName: "", lastName: "", password: "", confirm: "" });
  const a = useAction(acceptInviteAction);
  const r = a.result;
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        a.run({ token, ...v }, (x) => x.ok && router.push("/admin/login?invited=1"));
      }}
    >
      {r && !r.ok && !r.field && <FormAlert tone="error">{r.error}</FormAlert>}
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
      <PasswordField
        label="Password"
        hint="At least 12 characters, with upper- and lower-case letters, a number and a symbol."
        autoComplete="new-password"
        value={v.password}
        error={a.fieldError("password")}
        onChange={(e) => setV({ ...v, password: e.target.value })}
      />
      <PasswordField
        label="Confirm password"
        autoComplete="new-password"
        value={v.confirm}
        error={a.fieldError("confirm")}
        onChange={(e) => setV({ ...v, confirm: e.target.value })}
      />
      <SubmitButton pending={a.pending}>{a.pending ? "Creating…" : "Create my account"}</SubmitButton>
    </form>
  );
}
