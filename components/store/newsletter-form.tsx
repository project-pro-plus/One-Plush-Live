"use client";

import { useActionState, useState } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "cn";
import { subscribeToNewsletter, type NewsletterState } from "@/lib/actions/newsletter";
import { Turnstile } from "@/components/auth/turnstile";

const initial: NewsletterState = { status: "idle", message: "" };

export function NewsletterForm({
  tone = "light",
  id = "newsletter",
  source = "footer",
}: {
  tone?: "light" | "dark";
  id?: string;
  source?: "home" | "footer" | "popup";
}) {
  const [state, action, pending] = useActionState(subscribeToNewsletter, initial);
  // The bot check loads only once someone starts using the form — not on every page view.
  const [armed, setArmed] = useState(false);
  const dark = tone === "dark";

  if (state.status === "success") {
    return (
      <p role="status" className="py-3 text-sm">
        {state.message}
      </p>
    );
  }

  return (
    <form action={action} noValidate className="w-full" onFocus={() => setArmed(true)}>
      <input type="hidden" name="source" value={source} />
      <div className={cn("flex items-center border-b", dark ? "border-cream/50" : "border-current/60")}>
        <label htmlFor={`${id}-email`} className="sr-only">
          Email address
        </label>
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          maxLength={254}
          placeholder="Your email address"
          aria-invalid={state.status === "error" || undefined}
          aria-describedby={`${id}-msg`}
          className={cn(
            "h-12 min-w-0 flex-1 bg-transparent text-sm outline-none",
            dark ? "text-cream placeholder:text-cream/60" : "placeholder:text-current/55",
          )}
        />
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-12 items-center gap-2 pl-3 text-[0.68rem] font-medium tracking-[0.16em] uppercase transition-opacity hover:opacity-70 disabled:opacity-50"
        >
          {pending ? "Joining…" : "Join"}
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </button>
      </div>
      {armed && (
        <div className="mt-3">
          <Turnstile action="newsletter" />
        </div>
      )}
      <p
        id={`${id}-msg`}
        aria-live="polite"
        className={cn(
          "mt-3 min-h-5 text-xs",
          state.status === "error" ? (dark ? "text-[#f1b5ad]" : "text-danger") : "opacity-80",
        )}
      >
        {state.message || "Early access to launches, private offers and rituals. Unsubscribe any time."}
      </p>
    </form>
  );
}
