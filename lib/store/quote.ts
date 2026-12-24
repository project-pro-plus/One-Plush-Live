"use client";

import type { Quote } from "@/lib/cart/types";
import type { QuoteInput } from "@/lib/validation/checkout";

/** Delivery cost, ways to pay and total for a district, from the server. */
export async function fetchQuote(input: QuoteInput, signal?: AbortSignal): Promise<Quote | null> {
  try {
    const res = await fetch("/api/cart/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal,
    });
    return res.ok ? ((await res.json()) as Quote) : null;
  } catch {
    return null;
  }
}
