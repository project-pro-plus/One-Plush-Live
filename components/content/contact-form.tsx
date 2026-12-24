"use client";

import { useActionState, useState } from "react";
import { Turnstile } from "@/components/auth/turnstile";
import { Button } from "@/components/ui/button";
import { sendContactMessage, type ContactState } from "@/lib/actions/contact";

function Label({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <label htmlFor={`c-${k}`} className="mb-1.5 block text-[0.68rem] font-medium tracking-[0.14em] uppercase">
      {children}
    </label>
  );
}
function Err({ k, error }: { k: string; error?: string }) {
  return error ? (
    <p id={`c-${k}-err`} className="mt-1 text-xs text-danger">
      {error}
    </p>
  ) : null;
}

const field =
  "h-12 w-full border border-line bg-white px-4 text-sm outline-none focus-visible:border-ink aria-invalid:border-danger";

export function ContactForm() {
  const [state, action, pending] = useActionState(sendContactMessage, { status: "idle", message: "" } as ContactState);
  const [armed, setArmed] = useState(false);
  if (state.status === "success")
    return (
      <p role="status" className="border border-line bg-white p-6 font-serif text-xl font-light">
        {state.message}
      </p>
    );
  const err = (k: string) => state.fields?.[k];
  return (
    <form action={action} noValidate className="space-y-5" onFocus={() => setArmed(true)}>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label k="name">Name</Label>
          <input
            id="c-name"
            name="name"
            autoComplete="name"
            required
            maxLength={80}
            className={field}
            aria-invalid={!!err("name") || undefined}
            aria-describedby={err("name") ? "c-name-err" : undefined}
          />
          <Err k="name" error={err("name")} />
        </div>
        <div>
          <Label k="email">Email</Label>
          <input
            id="c-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            className={field}
            aria-invalid={!!err("email") || undefined}
            aria-describedby={err("email") ? "c-email-err" : undefined}
          />
          <Err k="email" error={err("email")} />
        </div>
        <div>
          <Label k="phone">Phone (optional)</Label>
          <input id="c-phone" name="phone" type="tel" autoComplete="tel" maxLength={20} className={field} />
        </div>
        <div>
          <Label k="topic">About</Label>
          <select id="c-topic" name="topic" className={field} defaultValue="order">
            <option value="order">An order</option>
            <option value="product">A product or shade</option>
            <option value="pre-order">A pre-order</option>
            <option value="wholesale">Business / wholesale</option>
            <option value="other">Something else</option>
          </select>
        </div>
      </div>
      <div>
        <Label k="message">Message</Label>
        <textarea
          id="c-message"
          name="message"
          required
          rows={6}
          maxLength={3000}
          className={`${field} h-auto py-3`}
          aria-invalid={!!err("message") || undefined}
          aria-describedby={err("message") ? "c-message-err" : undefined}
        />
        <Err k="message" error={err("message")} />
      </div>
      {/* Hidden from people; bots fill it in. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {armed && <Turnstile action="contact" />}
      {state.status === "error" && (
        <p role="alert" className="text-sm text-danger">
          {state.message}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send message"}
      </Button>
    </form>
  );
}
