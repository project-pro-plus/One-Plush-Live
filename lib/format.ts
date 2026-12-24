const lkr = new Intl.NumberFormat("en-LK", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats a rupee amount the way the brief asks: `Rs. 12,500.00`. */
export function formatLKR(amount: number): string {
  return `Rs. ${lkr.format(amount)}`;
}

/** Whole-number percentage saved between compare-at and selling price. */
export function percentOff(price: number, compareAt?: number | null): number | null {
  if (!compareAt || compareAt <= price) return null;
  return Math.round(((compareAt - price) / compareAt) * 100);
}

/** Money is stored as integer cents; shown as `Rs. 12,500.00`. */
export function formatCents(cents: number): string {
  return formatLKR(cents / 100);
}

const lkWhen = new Intl.DateTimeFormat("en-LK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Colombo" });

/** A date and time in Sri Lanka, e.g. "22 Dec 2026, 1:15 pm". */
export function formatWhen(iso: string): string {
  return lkWhen.format(new Date(iso));
}
