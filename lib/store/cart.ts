"use client";

import { useSyncExternalStore } from "react";
import { EMPTY_CART, type CartView } from "@/lib/cart/types";
import type { CartOp } from "@/lib/validation/checkout";

/**
 * The bag as last answered by the server (/api/cart). Nothing is calculated here:
 * every change is sent to the server, which replies with the whole bag re-priced.
 */
type State = {
  view: CartView;
  /** False until the first answer, so an empty bag isn't shown too early. */
  ready: boolean;
  /** Changes still on their way. */
  pending: number;
  error: string | null;
  /** Goes up whenever the bag's content may have changed (checkout re-quotes on it). */
  version: number;
};

const INITIAL: State = { view: EMPTY_CART, ready: false, pending: 0, error: null, version: 0 };
let state = INITIAL;
const listeners = new Set<() => void>();
const update = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};

export function useCart(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => INITIAL,
  );
}

const OFFLINE = "We couldn’t update your bag. Please check your connection and try again.";
/** One request at a time, in order, so a slow answer can't overwrite a newer one. */
let queue: Promise<unknown> = Promise.resolve();

/** Answers null when it worked, or the reason it didn't. `quiet`: the caller shows the reason itself. */
function request(init?: RequestInit, quiet = false): Promise<string | null> {
  update({ pending: state.pending + 1, error: null });
  const run = queue.then(async () => {
    try {
      const res = await fetch("/api/cart", { cache: "no-store", ...init });
      const body = (await res.json()) as CartView | { error: string };
      if (!res.ok || "error" in body) {
        const error = "error" in body ? body.error : OFFLINE;
        update({ pending: state.pending - 1, error: quiet ? null : error });
        return error;
      }
      update({ pending: state.pending - 1, view: body, ready: true, version: state.version + 1 });
      return null;
    } catch {
      update({ pending: state.pending - 1, error: init && !quiet ? OFFLINE : null });
      return OFFLINE;
    }
  });
  queue = run;
  return run;
}

const post = (op: CartOp, quiet?: boolean) =>
  request({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(op) }, quiet);
/** True when the change was saved. */
const send = (op: CartOp) => post(op).then((error) => error === null);

export const addToBag = (variantId: string, qty = 1) => send({ op: "add", variantId, qty });
export const removeFromBag = (variantId: string) => send({ op: "set", variantId, qty: 0 });
export const saveForLater = (variantId: string) => send({ op: "save", variantId });
export const moveToBag = (variantId: string) => send({ op: "restore", variantId });
export const removeSaved = (variantId: string) => send({ op: "unsave", variantId });
/** Answers with the reason a code was refused, or null when it was applied. */
export const applyCode = (code: string | null) => post({ op: "coupon", code }, true);
export const setGiftWrap = (wrap: boolean, message: string) => send({ op: "gift", wrap, message });

/** Resolves once every change made so far has been saved (or refused). */
export const cartSettled = () => queue;

/** Shows the new quantity at once; the server's answer then confirms or corrects it. */
export function setQty(variantId: string, qty: number) {
  update({
    view: {
      ...state.view,
      lines: state.view.lines.map((l) =>
        l.variantId === variantId ? { ...l, qty, lineTotalCents: l.priceCents * qty } : l,
      ),
    },
  });
  return send({ op: "set", variantId, qty }).then((ok) => ok || (refreshCart(true), false));
}

/** The server sent a newer bag along with something else (a checkout answer). */
export const receiveCart = (view: CartView) => update({ view, ready: true });

export async function refreshCart(keepError = false): Promise<void> {
  const error = keepError ? state.error : null;
  await request();
  if (error) update({ error });
}

/** Bags kept only in the browser by the earlier version of the shop are moved over once. */
const OLD_KEY = "op.bag.v1";
export async function startCart() {
  let old: { slug: string; sku?: string; qty: number }[] = [];
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(OLD_KEY) ?? "[]");
    if (Array.isArray(raw))
      old = raw
        .filter((l) => l && typeof l.slug === "string" && Number.isInteger(l.qty) && l.qty > 0)
        .slice(0, 40)
        .map((l) => ({ slug: l.slug, ...(typeof l.sku === "string" && { sku: l.sku }), qty: Math.min(10, l.qty) }));
    localStorage.removeItem(OLD_KEY);
  } catch {
    /* storage blocked or damaged: nothing to move */
  }
  if (old.length && (await send({ op: "import", items: old }))) return;
  await refreshCart();
}
