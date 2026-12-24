"use client";

import { useState } from "react";
import { FormAlert, SubmitButton, TextField } from "@/components/auth/fields";
import { useAction } from "@/components/account/use-action";
import { trackOrderAction, type TrackResult } from "@/lib/actions/account";
import { TrackResultView } from "@/components/order/track-result";

export function TrackForm({ initialOrder }: { initialOrder: string }) {
  const [orderNumber, setOrderNumber] = useState(initialOrder);
  const [contact, setContact] = useState("");
  const a = useAction<unknown, TrackResult>(trackOrderAction);
  const r = a.result;
  return (
    <div className="space-y-10">
      <form
        noValidate
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          a.run({ orderNumber, contact });
        }}
      >
        {r && !r.ok && !r.field && <FormAlert tone="error">{r.error}</FormAlert>}
        <TextField
          label="Order number"
          placeholder="OP-2026-000123"
          autoCapitalize="characters"
          value={orderNumber}
          error={a.fieldError("orderNumber")}
          onChange={(e) => setOrderNumber(e.target.value)}
          hint="It’s in your confirmation email."
        />
        <TextField
          label="Email or mobile number"
          autoComplete="email"
          value={contact}
          error={a.fieldError("contact")}
          onChange={(e) => setContact(e.target.value)}
          hint="The one given at checkout."
        />
        <SubmitButton pending={a.pending}>{a.pending ? "Looking…" : "Track order"}</SubmitButton>
      </form>
      {r?.ok && <TrackResultView order={r.order} />}
    </div>
  );
}
