"use client";

import { useState } from "react";
import { cn } from "cn";
import { Btn, useAdminAction } from "@/components/admin/form";
import { control } from "@/components/admin/ui-classes";
import { adjustStockAction } from "@/lib/actions/admin/inventory";

/** Inline stock change for one variant row. */
export function StockAdjust({ product, sku, stock }: { product: string; sku: string; stock: number }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"add" | "remove" | "set">("add");
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("received");
  const [note, setNote] = useState("");
  const act = useAdminAction(adjustStockAction);
  if (!open)
    return (
      <Btn variant="outline" onClick={() => setOpen(true)} aria-label={`Change stock for ${sku}`}>
        Change
      </Btn>
    );
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        act.run(
          { product, sku, mode, qty: Number(qty || 0), reason, note },
          (r) => r.ok && (setOpen(false), setQty(""), setNote("")),
        );
      }}
    >
      <select
        aria-label="How"
        className={cn(control, "h-9 w-auto")}
        value={mode}
        onChange={(e) => setMode(e.target.value as typeof mode)}
      >
        <option value="add">Add</option>
        <option value="remove">Remove</option>
        <option value="set">Set to</option>
      </select>
      <input
        aria-label="Quantity"
        className={cn(control, "h-9 w-20")}
        type="number"
        min={0}
        required
        value={qty}
        placeholder={mode === "set" ? String(stock) : "0"}
        onChange={(e) => setQty(e.target.value)}
      />
      <select
        aria-label="Reason"
        className={cn(control, "h-9 w-auto")}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      >
        <option value="received">New delivery</option>
        <option value="returned">Customer return</option>
        <option value="damaged">Damaged / expired</option>
        <option value="stocktake">Stock count</option>
        <option value="correction">Correction</option>
      </select>
      <input
        aria-label="Note"
        className={cn(control, "h-9 w-40")}
        placeholder="Note (optional)"
        maxLength={300}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <Btn type="submit" pending={act.pending}>
        Save
      </Btn>
      <Btn variant="ghost" onClick={() => setOpen(false)}>
        Cancel
      </Btn>
      {act.result && !act.result.ok && (
        <p role="alert" className="w-full text-xs text-danger">
          {act.result.error}
        </p>
      )}
    </form>
  );
}
