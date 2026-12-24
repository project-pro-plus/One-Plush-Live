"use client";

import { Btn, Notice, useAdminAction } from "@/components/admin/form";
import { markAllReadAction } from "@/lib/actions/admin/notifications";

export function MarkAllRead() {
  const a = useAdminAction(() => markAllReadAction());
  return (
    <div className="flex items-center gap-3">
      <Notice result={a.result} />
      <Btn variant="outline" pending={a.pending} onClick={() => a.run(undefined)}>
        Mark all as read
      </Btn>
    </div>
  );
}
