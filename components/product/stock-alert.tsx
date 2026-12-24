"use client";

import { useRef, useState } from "react";
import { FormAlert } from "@/components/auth/fields";
import { Turnstile, type TurnstileHandle } from "@/components/auth/turnstile";
import { inputClass } from "@/components/auth/fields";
import { useAction } from "@/components/account/use-action";
import { subscribeAlertAction } from "@/lib/actions/account";

/** "Email me when it's back" (sold out) or "Tell me if the price drops" (in stock). */
export function StockAlert({ variantId, kind }: { variantId: string; kind: "restock" | "price" }) {
  const [open, setOpen] = useState(kind === "restock");
  const [email, setEmail] = useState("");
  const token = useRef<string | undefined>(undefined);
  const ts = useRef<TurnstileHandle>(null);
  const a = useAction(subscribeAlertAction);
  const r = a.result;
  if (r?.ok) return <FormAlert tone="success">{r.message}</FormAlert>;
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-xs text-taupe-strong underline underline-offset-4 hover:text-ink"
      >
        Tell me if the price drops
      </button>
    );
  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        a.run({ variantId, kind, email, turnstileToken: token.current }, (x) => !x.ok && ts.current?.reset());
      }}
    >
      <p className="text-sm">
        {kind === "restock" ? "Email me when it’s back in stock" : "Email me if the price drops"}
      </p>
      <div className="flex gap-2">
        <label className="sr-only" htmlFor={`alert-${kind}`}>
          Email address
        </label>
        <input
          id={`alert-${kind}`}
          type="email"
          autoComplete="email"
          placeholder="Your email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={!!a.fieldError("email") || undefined}
          className={inputClass}
        />
        <button
          type="submit"
          disabled={a.pending}
          className="h-12 shrink-0 bg-ink px-5 text-xs font-medium tracking-[0.14em] text-cream uppercase disabled:opacity-60"
        >
          {a.pending ? "…" : "Notify me"}
        </button>
      </div>
      {r && !r.ok && <p className="text-xs text-danger">{r.error}</p>}
      <p className="text-xs text-taupe-strong">Signed in? We’ll use your account email. One email, no newsletter.</p>
      <Turnstile ref={ts} action="alert" onToken={(t) => (token.current = t)} />
    </form>
  );
}
