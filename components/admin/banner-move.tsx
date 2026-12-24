"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { Btn, useAdminAction } from "@/components/admin/form";
import { moveBannerAction } from "@/lib/actions/admin/content";

export function BannerMove({ id }: { id: string }) {
  const act = useAdminAction((d: -1 | 1) => moveBannerAction(id, d));
  return (
    <span className="flex gap-1">
      <Btn variant="ghost" aria-label="Move up" disabled={act.pending} onClick={() => act.run(-1)}>
        <ArrowUp className="size-4" />
      </Btn>
      <Btn variant="ghost" aria-label="Move down" disabled={act.pending} onClick={() => act.run(1)}>
        <ArrowDown className="size-4" />
      </Btn>
    </span>
  );
}
