"use client";

import { useRouter } from "next/navigation";
import { useAuthAction } from "@/components/auth/use-auth-action";
import { addressAction } from "@/lib/actions/checkout";

export function AddressButtons({ id, isDefault, name }: { id: string; isDefault: boolean; name: string }) {
  const router = useRouter();
  const { pending, result, run } = useAuthAction(addressAction);
  const act = (op: "default" | "remove") => run({ id, op }, (r) => r.ok && router.refresh());
  const cls = "min-h-10 text-xs underline underline-offset-4 disabled:opacity-50";
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-5">
      {isDefault ? (
        <span className="text-xs text-success">Default address</span>
      ) : (
        <button type="button" disabled={pending} onClick={() => act("default")} className={cls}>
          Make default<span className="sr-only">: {name}</span>
        </button>
      )}
      <button type="button" disabled={pending} onClick={() => act("remove")} className={cls}>
        Remove<span className="sr-only">: {name}</span>
      </button>
      {result && !result.ok && <span className="text-xs text-danger">{result.error}</span>}
    </div>
  );
}
