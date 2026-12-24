"use client";

import { useState, useTransition } from "react";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import type { ActionResult } from "@/lib/actions/auth";

/**
 * Runs a server action from a React Hook Form submit: shows pending state,
 * maps server field errors back onto the form, and lets redirects from the
 * action navigate normally.
 */
export function useAuthAction<T extends FieldValues>(
  action: (input: unknown) => Promise<ActionResult | void>,
  setError?: UseFormSetError<T>,
) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  function run(input: unknown, onDone?: (r: ActionResult) => void) {
    setResult(null);
    startTransition(async () => {
      try {
        const r = await action(input);
        if (!r) return;
        setResult(r);
        if (!r.ok && r.fields && setError) {
          for (const [field, message] of Object.entries(r.fields))
            setError(field as Path<T>, { type: "server", message });
        }
        onDone?.(r);
      } catch (err) {
        // Redirects are thrown as special errors and must propagate.
        if (
          err &&
          typeof err === "object" &&
          "digest" in err &&
          String((err as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")
        )
          throw err;
        setResult({ ok: false, error: "We couldn’t complete that just now. Please try again in a moment." });
      }
    });
  }

  return { pending, result, run, setResult };
}
