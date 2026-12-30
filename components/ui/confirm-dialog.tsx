"use client";

import { useEffect, useId, useState, useSyncExternalStore, type ReactNode } from "react";
import { AlertTriangle, Info } from "lucide-react";
import { Dialog as D } from "radix-ui";
import { cn } from "cn";

/**
 * The site's own confirm / alert / prompt boxes, used instead of the browser's
 * `window.confirm()` and friends. Call them from any client code; <DialogHost /> in the root
 * layout draws whichever one is open.
 *
 *   if (await confirmDialog({ title: "Delete this?", tone: "danger" })) …
 */
type Base = {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** "danger" paints the confirm button red and shows a warning sign. */
  tone?: "default" | "danger";
};
export type ConfirmOptions = Base & {
  /** The person must type this exactly before the confirm button works (for things that can’t be undone). */
  typeToConfirm?: string;
};
export type PromptOptions = Base & { label?: string; defaultValue?: string; placeholder?: string };

type Req = { id: number } & (
  | { kind: "confirm"; opts: ConfirmOptions; done: (v: boolean) => void }
  | { kind: "alert"; opts: Base; done: () => void }
  | { kind: "prompt"; opts: PromptOptions; done: (v: string | null) => void }
);
type NewReq = Req extends infer R ? (R extends Req ? Omit<R, "id"> : never) : never;

let queue: Req[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const push = (r: NewReq) => {
  queue = [...queue, { ...r, id: nextId++ } as Req];
  emit();
};
const pop = () => {
  queue = queue.slice(1);
  emit();
};

export const confirmDialog = (opts: ConfirmOptions) =>
  new Promise<boolean>((done) => push({ kind: "confirm", opts, done }));
export const alertDialog = (opts: Base | string) =>
  new Promise<void>((done) => push({ kind: "alert", opts: typeof opts === "string" ? { title: opts } : opts, done }));
export const promptDialog = (opts: PromptOptions) =>
  new Promise<string | null>((done) => push({ kind: "prompt", opts, done }));

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function DialogHost() {
  const req = useSyncExternalStore(
    subscribe,
    () => queue[0] ?? null,
    () => null,
  );
  // A key per request, so typed text never carries over to the next box.
  return req ? <Box key={req.id} req={req} /> : null;
}

function Box({ req }: { req: Req }) {
  const { opts } = req;
  const danger = opts.tone === "danger";
  const typed = req.kind === "confirm" ? req.opts.typeToConfirm : undefined;
  const [text, setText] = useState(req.kind === "prompt" ? (req.opts.defaultValue ?? "") : "");
  const [open, setOpen] = useState(true);
  const inputId = useId();
  const blocked = typed != null && text.trim() !== typed;

  const finish = (ok: boolean) => {
    if (req.kind === "confirm") req.done(ok);
    else if (req.kind === "prompt") req.done(ok ? text : null);
    else req.done();
    setOpen(false);
  };
  // Let the closing animation play before the next box (or nothing) is drawn.
  useEffect(() => {
    if (open) return;
    const t = setTimeout(pop, 150);
    return () => clearTimeout(t);
  }, [open]);

  const Icon = danger ? AlertTriangle : Info;
  return (
    <D.Root open={open} onOpenChange={(o) => !o && open && finish(false)}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-[100] bg-ink/40 backdrop-blur-[2px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <D.Content
          role="alertdialog"
          onPointerDownOutside={(e) => typed != null && e.preventDefault()}
          className="fixed top-1/2 left-1/2 z-[101] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 border border-line bg-ivory p-6 text-ink shadow-[0_24px_60px_-20px_rgb(0_0_0/0.35)] outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!blocked) finish(true);
            }}
          >
            <div className="flex gap-4">
              <span
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-full",
                  danger ? "bg-danger/10 text-danger" : "bg-sand text-ink",
                )}
                aria-hidden="true"
              >
                <Icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <D.Title className="font-serif text-2xl leading-tight">{opts.title}</D.Title>
                {opts.message ? (
                  <D.Description asChild>
                    <div className="mt-2 text-sm leading-relaxed text-taupe-strong">{opts.message}</div>
                  </D.Description>
                ) : (
                  <D.Description className="sr-only">{opts.title}</D.Description>
                )}
                {(req.kind === "prompt" || typed != null) && (
                  <div className="mt-4">
                    <label
                      htmlFor={inputId}
                      className="mb-1.5 block text-[0.66rem] font-medium tracking-[0.12em] text-taupe-strong uppercase"
                    >
                      {req.kind === "prompt" ? (req.opts.label ?? "Value") : <>Type “{typed}” to confirm</>}
                    </label>
                    <input
                      id={inputId}
                      autoFocus
                      autoComplete="off"
                      value={text}
                      placeholder={req.kind === "prompt" ? req.opts.placeholder : typed}
                      onChange={(e) => setText(e.target.value)}
                      className="h-10 w-full rounded-[2px] border border-line bg-white px-3 text-sm text-ink outline-none focus:border-ink"
                    />
                  </div>
                )}
              </div>
            </div>
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              {req.kind !== "alert" && (
                <button
                  type="button"
                  onClick={() => finish(false)}
                  className="h-10 border border-line bg-white px-4 text-xs font-medium tracking-[0.12em] uppercase hover:border-ink"
                >
                  {opts.cancelLabel ?? "Cancel"}
                </button>
              )}
              <button
                type="submit"
                autoFocus={req.kind !== "prompt" && typed == null && !danger}
                disabled={blocked}
                className={cn(
                  "h-10 px-4 text-xs font-medium tracking-[0.12em] uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                  danger ? "bg-danger text-white hover:bg-danger/85" : "bg-ink text-cream hover:bg-ink/85",
                )}
              >
                {opts.confirmLabel ?? (req.kind === "alert" ? "OK" : "Confirm")}
              </button>
            </div>
          </form>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
