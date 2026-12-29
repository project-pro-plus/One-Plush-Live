"use client";

import { useState } from "react";
import { cn } from "cn";
import { Btn, ConfirmBtn, Input, Notice, Select, useAdminAction } from "@/components/admin/form";
import { control } from "@/components/admin/ui-classes";
import {
  changeStaffRoleAction,
  inviteStaffAction,
  revokeInviteAction,
  setStaffActiveAction,
} from "@/lib/actions/admin/staff";
import { ROLE_LABELS, type StaffRole } from "@/lib/auth/rbac";

const ROLES = Object.entries(ROLE_LABELS) as [StaffRole, string][];

export function InviteForm() {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<StaffRole>("order_staff");
  const a = useAdminAction((x: { email: string; role: StaffRole }) => inviteStaffAction(x));
  return (
    <div className="space-y-3">
      <Notice result={a.result} />
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
        <Input
          label="Email"
          type="email"
          value={email}
          error={a.fieldError("email")}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Select label="Role" value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
          {ROLES.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </Select>
        <Btn pending={a.pending} onClick={() => a.run({ email, role }, (r) => r.ok && setEmail(""))}>
          Send invitation
        </Btn>
      </div>
    </div>
  );
}

export function StaffRowActions({
  id,
  role,
  active,
  self,
}: {
  id: string;
  role: StaffRole;
  active: boolean;
  self: boolean;
}) {
  const [r, setR] = useState(role);
  const change = useAdminAction((x: StaffRole) => changeStaffRoleAction(id, x));
  const toggle = useAdminAction((x: boolean) => setStaffActiveAction(id, x));
  if (self) return <span className="text-xs text-taupe-strong">You</span>;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Role"
          className={cn(control, "h-9 w-auto")}
          value={r}
          onChange={(e) => setR(e.target.value as StaffRole)}
        >
          {ROLES.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        {r !== role && (
          <Btn pending={change.pending} onClick={() => change.run(r)}>
            Change role
          </Btn>
        )}
        <ConfirmBtn
          variant="outline"
          pending={toggle.pending}
          question={
            active ? "Switch this account off? They’re signed out straight away." : "Switch this account back on?"
          }
          onConfirm={() => toggle.run(!active)}
        >
          {active ? "Switch off" : "Switch on"}
        </ConfirmBtn>
      </div>
      <Notice result={change.result ?? toggle.result} />
    </div>
  );
}

export function RevokeInvite({ id }: { id: string }) {
  const a = useAdminAction((x: string) => revokeInviteAction(x));
  return (
    <ConfirmBtn variant="outline" pending={a.pending} question="Cancel this invitation?" onConfirm={() => a.run(id)}>
      Cancel
    </ConfirmBtn>
  );
}
