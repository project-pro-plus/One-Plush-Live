"use client";

import { useState, useTransition } from "react";

type Result = { ok: true; message?: string } | { ok: false; error: string; field?: string };

/** Runs a customer server action: pending state, the reply, and the field it points at. */
export function useAction<I, R extends Result>(action: (input: I) => Promise<R>) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<R | null>(null);
  function run(input: I, then?: (r: R) => void) {
    setResult(null);
    start(async () => {
      try {
        const r = await action(input);
        setResult(r);
        then?.(r);
      } catch {
        setResult({ ok: false, error: "We couldn’t complete that just now. Please try again in a moment." } as R);
      }
    });
  }
  const fieldError = (name: string) => (result && !result.ok && result.field === name ? result.error : undefined);
  const message = result ? (result.ok ? result.message : result.field ? undefined : result.error) : undefined;
  return { pending, result, run, fieldError, message, reset: () => setResult(null) };
}
