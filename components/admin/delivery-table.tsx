"use client";

import { useState } from "react";
import { Btn, Notice, useAdminAction } from "@/components/admin/form";
import { Table, td } from "@/components/admin/ui";
import { control } from "@/components/admin/ui-classes";
import { saveDeliveryZonesAction } from "@/lib/actions/admin/delivery";

export type ZoneRow = {
  district: string;
  province: string;
  fee: string;
  eta: string;
  express: boolean;
  expressFee: string;
  expressEta: string;
  cod: boolean;
  active: boolean;
};

export function DeliveryTable({ initial }: { initial: ZoneRow[] }) {
  const [rows, setRows] = useState(initial);
  const [all, setAll] = useState("");
  const save = useAdminAction((x: ZoneRow[]) =>
    saveDeliveryZonesAction(
      x.map((r) => ({
        district: r.district,
        fee: r.fee,
        eta: r.eta,
        express: r.express,
        expressFee: r.expressFee,
        expressEta: r.expressEta,
        cod: r.cod,
        active: r.active,
      })),
    ),
  );
  const set = <K extends keyof ZoneRow>(i: number, k: K, v: ZoneRow[K]) =>
    setRows((p) => p.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const small = `${control} h-9 px-2`;
  return (
    <div className="space-y-4">
      <Notice result={save.result} />
      <div className="flex flex-wrap items-end gap-2 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-taupe-strong">Set every standard fee to (Rs.)</span>
          <input className={`${small} w-32`} inputMode="decimal" value={all} onChange={(e) => setAll(e.target.value)} />
        </label>
        <Btn variant="outline" onClick={() => all && setRows((p) => p.map((r) => ({ ...r, fee: all })))}>
          Apply to all
        </Btn>
      </div>
      <Table
        head={[
          "District",
          "Standard fee (Rs.)",
          "Delivery time",
          "Express",
          "Express extra (Rs.)",
          "Express time",
          "Cash on delivery",
          "Deliver here",
        ]}
      >
        {rows.map((r, i) => (
          <tr key={r.district}>
            <td className={td}>
              <span className="font-medium">{r.district}</span>
              <span className="block text-xs text-taupe-strong">{r.province}</span>
            </td>
            <td className={td}>
              <input
                aria-label={`${r.district} fee`}
                className={`${small} w-24 min-w-24`}
                inputMode="decimal"
                value={r.fee}
                onChange={(e) => set(i, "fee", e.target.value)}
              />
            </td>
            <td className={td}>
              <input
                aria-label={`${r.district} delivery time`}
                className={`${small} w-44 min-w-44`}
                value={r.eta}
                onChange={(e) => set(i, "eta", e.target.value)}
              />
            </td>
            <td className={td}>
              <input
                type="checkbox"
                aria-label={`${r.district} express`}
                checked={r.express}
                onChange={(e) => set(i, "express", e.target.checked)}
              />
            </td>
            <td className={td}>
              <input
                aria-label={`${r.district} express extra`}
                className={`${small} w-24`}
                inputMode="decimal"
                disabled={!r.express}
                value={r.expressFee}
                onChange={(e) => set(i, "expressFee", e.target.value)}
              />
            </td>
            <td className={td}>
              <input
                aria-label={`${r.district} express time`}
                className={`${small} w-40 min-w-40`}
                disabled={!r.express}
                value={r.expressEta}
                onChange={(e) => set(i, "expressEta", e.target.value)}
              />
            </td>
            <td className={td}>
              <input
                type="checkbox"
                aria-label={`${r.district} cash on delivery`}
                checked={r.cod}
                onChange={(e) => set(i, "cod", e.target.checked)}
              />
            </td>
            <td className={td}>
              <input
                type="checkbox"
                aria-label={`Deliver to ${r.district}`}
                checked={r.active}
                onChange={(e) => set(i, "active", e.target.checked)}
              />
            </td>
          </tr>
        ))}
      </Table>
      <div className="sticky bottom-0 z-10 -mx-5 flex justify-end border-t border-line bg-cream/95 px-5 py-3 backdrop-blur sm:-mx-8 sm:px-8">
        <Btn pending={save.pending} onClick={() => save.run(rows)}>
          Save rates
        </Btn>
      </div>
    </div>
  );
}
