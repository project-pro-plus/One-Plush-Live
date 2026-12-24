"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Btn, ConfirmBtn, Input, Notice, TextArea, useAdminAction } from "@/components/admin/form";
import { deleteCustomerAction, saveCustomerNotesAction, setCustomerBlockedAction } from "@/lib/actions/admin/customers";

export function CustomerNotes({ id, initial }: { id: string; initial: string }) {
  const [v, setV] = useState(initial);
  const save = useAdminAction((x: string) => saveCustomerNotesAction(id, x));
  return (
    <div className="space-y-3">
      <Notice result={save.result} />
      <TextArea
        label="Staff notes (customers never see these)"
        rows={4}
        value={v}
        onChange={(e) => setV(e.target.value)}
      />
      <Btn variant="outline" pending={save.pending} onClick={() => save.run(v)}>
        Save notes
      </Btn>
    </div>
  );
}

export function CustomerActions({
  id,
  email,
  blocked,
  deletionRequested,
}: {
  id: string;
  email: string;
  blocked: boolean;
  deletionRequested: boolean;
}) {
  const router = useRouter();
  const block = useAdminAction((b: boolean) => setCustomerBlockedAction(id, b));
  const del = useAdminAction((x: string) => deleteCustomerAction(id, x), { refresh: false });
  const [confirm, setConfirm] = useState("");
  return (
    <div className="space-y-5">
      <Notice result={block.result ?? del.result} />
      <ConfirmBtn
        variant="outline"
        pending={block.pending}
        question={
          blocked ? "Let this customer sign in again?" : "Block this customer? They’re signed out and can’t sign in."
        }
        onConfirm={() => block.run(!blocked)}
      >
        {blocked ? "Unblock" : "Block"}
      </ConfirmBtn>
      <div className="space-y-2 border-t border-line pt-4">
        <p className="text-sm font-medium">Delete account{deletionRequested ? " (requested by the customer)" : ""}</p>
        <p className="text-xs text-taupe-strong">
          Removes their details, addresses, wishlist, bag, alerts, newsletter sign-up and reviews. Their orders stay
          with the details given at checkout.
        </p>
        <Input
          label="Type their email to confirm"
          value={confirm}
          error={del.fieldError("confirm")}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder={email}
        />
        <ConfirmBtn
          variant="danger"
          pending={del.pending}
          question="Delete this account? This can’t be undone."
          onConfirm={() => del.run(confirm, (r) => r.ok && router.push("/admin/customers"))}
        >
          Delete account
        </ConfirmBtn>
      </div>
    </div>
  );
}
