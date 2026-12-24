"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCents } from "@/lib/format";

/** One series → no legend. Line colour is the validated single-series blue; text stays in the ink tokens. */
const LINE = "#257de0";
const short = (day: string) =>
  new Date(`${day}T00:00:00+05:30`).toLocaleDateString("en-LK", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Colombo",
  });
const compact = (cents: number) => {
  const r = cents / 100;
  return r >= 1_000_000
    ? `${(r / 1_000_000).toFixed(1)}M`
    : r >= 1000
      ? `${Math.round(r / 1000)}k`
      : String(Math.round(r));
};

export function SalesChart({ days }: { days: { day: string; revenueCents: number; orders: number }[] }) {
  return (
    <figure>
      <div className="h-64" role="img" aria-label="Daily sales for the last 30 days. The table below has the figures.">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={days} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--color-line)" />
            <XAxis
              dataKey="day"
              tickFormatter={short}
              tick={{ fontSize: 11, fill: "var(--color-taupe-strong)" }}
              tickLine={false}
              axisLine={{ stroke: "var(--color-line)" }}
              interval="preserveStartEnd"
              minTickGap={28}
            />
            <YAxis
              tickFormatter={compact}
              tick={{ fontSize: 11, fill: "var(--color-taupe-strong)" }}
              tickLine={false}
              axisLine={false}
              width={44}
            />
            <Tooltip
              cursor={{ stroke: "var(--color-ink)", strokeWidth: 1, strokeDasharray: "3 3" }}
              content={({ active, payload }) => {
                const p = active && payload?.[0]?.payload;
                if (!p) return null;
                return (
                  <div className="border border-line bg-white px-3 py-2 text-xs shadow-sm">
                    <p className="font-medium">{short(p.day)}</p>
                    <p className="mt-1 tabular-nums">{formatCents(p.revenueCents)}</p>
                    <p className="text-taupe-strong tabular-nums">
                      {p.orders} order{p.orders === 1 ? "" : "s"}
                    </p>
                  </div>
                );
              }}
            />
            <Line
              type="monotone"
              dataKey="revenueCents"
              stroke={LINE}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, stroke: "#fff", strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-3 text-xs">
        <summary className="cursor-pointer text-taupe-strong">Show as a table</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <thead>
            <tr className="text-taupe-strong">
              <th className="py-1 font-normal">Day</th>
              <th className="py-1 font-normal">Sales</th>
              <th className="py-1 font-normal">Orders</th>
            </tr>
          </thead>
          <tbody>
            {[...days].reverse().map((d) => (
              <tr key={d.day} className="border-t border-line">
                <td className="py-1">{short(d.day)}</td>
                <td className="py-1">{formatCents(d.revenueCents)}</td>
                <td className="py-1">{d.orders}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
