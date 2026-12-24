"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

/** Sends the shopper to PayHere's own payment page. The button is there if scripts are slow or blocked. */
export function PayHereForm({ action, fields }: { action: string; fields: Record<string, string> }) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const t = setTimeout(() => form.current?.submit(), 400);
    return () => clearTimeout(t);
  }, []);
  return (
    <form ref={form} method="post" action={action}>
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <Button type="submit">Continue to PayHere</Button>
    </form>
  );
}

/** Looks again every few seconds (for two minutes) until PayHere's confirmation has arrived. */
export function RefreshUntilPaid() {
  const router = useRouter();
  useEffect(() => {
    let left = 30;
    const t = setInterval(() => {
      if (left-- <= 0) clearInterval(t);
      else router.refresh();
    }, 4000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
