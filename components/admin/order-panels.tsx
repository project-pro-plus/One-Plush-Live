"use client";

import { useState } from "react";
import { Btn, Check, ConfirmBtn, Input, Notice, Select, TextArea, useAdminAction } from "@/components/admin/form";
import {
  addOrderNoteAction,
  changeOrderStatusAction,
  confirmPaymentAction,
  recordRefundAction,
  resendConfirmationAction,
  setWaybillAction,
  updateOrderAddressAction,
} from "@/lib/actions/admin/orders";
import { DISTRICT_NAMES } from "@/lib/config/geo";
import { STATUS_LABEL, type OrderStatus } from "@/lib/orders/status";

/** Steps the customer is emailed about (mirrors lib/orders/emails.ts). */
const EMAILED: OrderStatus[] = [
  "paid",
  "handed_to_courier",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "refunded",
  "returned",
];

export function StatusForm({ id, next, waybill }: { id: string; next: OrderStatus[]; waybill: string | null }) {
  const [to, setTo] = useState<OrderStatus | "">(next[0] ?? "");
  const [note, setNote] = useState("");
  const [wb, setWb] = useState(waybill ?? "");
  const [notify, setNotify] = useState(true);
  const [restock, setRestock] = useState(true);
  const act = useAdminAction(changeOrderStatusAction);
  if (!next.length) return <p className="text-sm text-taupe-strong">This order is closed.</p>;
  const submit = () => {
    if (!to) return;
    act.run({ id, to, note, waybill: wb, notify, restock }, (r) => r.ok && setNote(""));
  };
  const destructive = to === "cancelled" || to === "returned";
  return (
    <div className="space-y-3">
      <Select label="Move to" value={to} onChange={(e) => setTo(e.target.value as OrderStatus)}>
        {next.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABEL[s]}
          </option>
        ))}
      </Select>
      {to === "handed_to_courier" && (
        <Input
          label="Pronto Lanka waybill no."
          value={wb}
          onChange={(e) => setWb(e.target.value)}
          error={act.fieldError("waybill")}
          autoComplete="off"
        />
      )}
      <TextArea
        label="Message (optional)"
        hint={notify && to && EMAILED.includes(to) ? "Included in the customer’s email." : "Kept with the order."}
        rows={2}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      {to === "returned" && (
        <Check label="Put the items back in stock" checked={restock} onChange={(e) => setRestock(e.target.checked)} />
      )}
      {to && EMAILED.includes(to) && (
        <Check label="Email the customer" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
      )}
      {to === "cancelled" && (
        <p className="text-xs text-taupe-strong">
          Cancelling puts the stock back. Money already paid stays recorded until you record a refund.
        </p>
      )}
      {destructive ? (
        <ConfirmBtn
          question={`Mark this order “${to ? STATUS_LABEL[to] : ""}”? This can’t be undone.`}
          onConfirm={submit}
          pending={act.pending}
          variant="danger"
          className="w-full"
        >
          {to ? STATUS_LABEL[to] : "Update"}
        </ConfirmBtn>
      ) : (
        <Btn onClick={submit} pending={act.pending} className="w-full">
          Update status
        </Btn>
      )}
      <Notice result={act.result} />
    </div>
  );
}

export function ConfirmPayment({
  id,
  method,
  amount,
}: {
  id: string;
  method: "cod" | "bank_transfer";
  amount: string;
}) {
  const act = useAdminAction(confirmPaymentAction);
  const q =
    method === "cod"
      ? `Confirm Pronto Lanka handed over ${amount} cash for this order?`
      : `Confirm ${amount} has arrived in the bank account? The order becomes Paid and the customer is emailed.`;
  return (
    <div className="space-y-2">
      <ConfirmBtn question={q} onConfirm={() => act.run(id)} pending={act.pending} className="w-full">
        {method === "cod" ? "Cash collected" : "Transfer received"}
      </ConfirmBtn>
      <Notice result={act.result} />
    </div>
  );
}

export function RefundForm({ id, maxRupees }: { id: string; maxRupees: number }) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [notify, setNotify] = useState(true);
  const act = useAdminAction(recordRefundAction);
  return (
    <details className="border-t border-line pt-3">
      <summary className="cursor-pointer text-sm font-medium">Record a refund</summary>
      <div className="mt-3 space-y-3">
        <p className="text-xs text-taupe-strong">
          Make the refund in PayHere or by bank transfer first, then record it here. Up to Rs.{" "}
          {maxRupees.toLocaleString("en-LK", { minimumFractionDigits: 2 })}.
        </p>
        <Input
          label="Amount (Rs.)"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={act.fieldError("amount")}
        />
        <Input
          label="How it was refunded"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          error={act.fieldError("note")}
          placeholder="e.g. PayHere refund 320045…"
        />
        <Check label="Email the customer" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
        <ConfirmBtn
          question={`Record a refund of Rs. ${amount || "0"}?`}
          onConfirm={() => act.run({ id, amount, note, notify }, (r) => r.ok && (setAmount(""), setNote("")))}
          pending={act.pending}
          variant="outline"
          className="w-full"
        >
          Record refund
        </ConfirmBtn>
        <Notice result={act.result} />
      </div>
    </details>
  );
}

export function NoteForm({ id }: { id: string }) {
  const [body, setBody] = useState("");
  const [customer, setCustomer] = useState(false);
  const act = useAdminAction(addOrderNoteAction);
  return (
    <div className="space-y-3">
      <TextArea
        label="Add a note"
        rows={3}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        error={act.fieldError("body")}
      />
      <Check
        label="Show to the customer (emailed and on their order page)"
        checked={customer}
        onChange={(e) => setCustomer(e.target.checked)}
      />
      <Btn
        variant="outline"
        pending={act.pending}
        onClick={() => act.run({ id, body, customer }, (r) => r.ok && (setBody(""), setCustomer(false)))}
      >
        Add note
      </Btn>
      <Notice result={act.result} />
    </div>
  );
}

export function WaybillForm({
  id,
  waybill,
  trackingUrl,
}: {
  id: string;
  waybill: string | null;
  trackingUrl: string | null;
}) {
  const [wb, setWb] = useState(waybill ?? "");
  const act = useAdminAction(setWaybillAction);
  return (
    <div className="space-y-2">
      <div className="flex items-end gap-2">
        <Input
          label="Waybill no."
          className="flex-1"
          value={wb}
          onChange={(e) => setWb(e.target.value)}
          error={act.fieldError("waybill")}
          autoComplete="off"
        />
        <Btn variant="outline" pending={act.pending} onClick={() => act.run({ id, waybill: wb })}>
          Save
        </Btn>
      </div>
      {trackingUrl && (
        <a
          href={trackingUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs underline underline-offset-4"
        >
          Open tracking page
        </a>
      )}
      <Notice result={act.result} />
    </div>
  );
}

export type AddressValue = {
  firstName: string;
  lastName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  district: string;
  postalCode: string;
  landmark: string;
};

export function AddressForm({ id, value }: { id: string; value: AddressValue }) {
  const [v, setV] = useState(value);
  const act = useAdminAction(updateOrderAddressAction);
  const f = (k: keyof AddressValue) => ({
    value: v[k],
    onChange: (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value }),
    error: act.fieldError(k),
  });
  return (
    <details className="border-t border-line pt-3">
      <summary className="cursor-pointer text-sm font-medium">Edit address</summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Input label="First name" {...f("firstName")} />
        <Input label="Last name" {...f("lastName")} />
        <Input label="Mobile" {...f("phone")} className="sm:col-span-2" />
        <Input label="Street address" {...f("line1")} className="sm:col-span-2" />
        <Input label="Apartment, etc." {...f("line2")} className="sm:col-span-2" />
        <Input label="Town / city" {...f("city")} />
        <Select label="District" {...f("district")}>
          {[...DISTRICT_NAMES].sort().map((d) => (
            <option key={d}>{d}</option>
          ))}
        </Select>
        <Input label="Postal code" {...f("postalCode")} />
        <Input label="Landmark" {...f("landmark")} />
        <Btn className="sm:col-span-2" pending={act.pending} onClick={() => act.run({ id, ...v })}>
          Save address
        </Btn>
        <div className="sm:col-span-2">
          <Notice result={act.result} />
        </div>
      </div>
    </details>
  );
}

export function ResendConfirmation({ id }: { id: string }) {
  const act = useAdminAction(resendConfirmationAction, { refresh: false });
  return (
    <>
      <ConfirmBtn
        question="Email the order confirmation to the customer again?"
        onConfirm={() => act.run(id)}
        pending={act.pending}
        variant="outline"
      >
        Resend confirmation
      </ConfirmBtn>
      <div className="basis-full">
        <Notice result={act.result} />
      </div>
    </>
  );
}
