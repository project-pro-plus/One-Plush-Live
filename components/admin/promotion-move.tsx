"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { Btn, useAdminAction } from "@/components/admin/form";
import { movePromotionAction } from "@/lib/actions/admin/promotions";

/** Up / down in Admin → Offers: higher in the list = higher priority. */
export function PromotionMove({ id, first, last }: { id: string; first: boolean; last: boolean }) {
  const act = useAdminAction((d: "up" | "down") => movePromotionAction(id, d));
  return (
    <span className="flex gap-1">
      <Btn variant="ghost" aria-label="Move up" disabled={act.pending || first} onClick={() => act.run("up")}>
        <ArrowUp className="size-4" aria-hidden="true" />
      </Btn>
      <Btn variant="ghost" aria-label="Move down" disabled={act.pending || last} onClick={() => act.run("down")}>
        <ArrowDown className="size-4" aria-hidden="true" />
      </Btn>
    </span>
  );
}
