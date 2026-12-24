"use client";

import { useEffect, useState } from "react";

/** "2d 04:12:09" until the sale ends. The clock is read only in effects. */
export function SaleTimer({ endsAt }: { endsAt: string }) {
  const end = new Date(endsAt).getTime();
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, end - Date.now()));
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [end]);
  if (left == null) return <span className="tabular-nums">…</span>;
  const s = Math.floor(left / 1000);
  const d = Math.floor(s / 86400);
  const hms = [Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  return (
    <span className="tabular-nums" role="timer" aria-live="off">
      {d > 0 ? `${d}d ` : ""}
      {hms}
    </span>
  );
}
