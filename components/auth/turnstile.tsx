"use client";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";

/**
 * Cloudflare Turnstile (bot check). Renders nothing when NEXT_PUBLIC_TURNSTILE_SITE_KEY
 * isn't set (development). The script loads only when the widget mounts, so
 * pages without a protected form never pay for it.
 *
 * The widget adds a hidden `cf-turnstile-response` input inside the form, and
 * also reports the token through `onToken` for React Hook Form forms.
 */

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loader: Promise<void> | null = null;

function loadScript() {
  loader ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loader = null;
      reject(new Error("Turnstile failed to load"));
    };
    document.head.appendChild(s);
  });
  return loader;
}

export type TurnstileHandle = { reset: () => void };

export function Turnstile({
  onToken,
  action,
  ref,
}: {
  onToken?: (token: string | undefined) => void;
  action?: string;
  ref?: Ref<TurnstileHandle>;
}) {
  const el = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const cb = useRef(onToken);
  useEffect(() => {
    cb.current = onToken;
  }, [onToken]);

  useImperativeHandle(ref, () => ({
    reset: () => {
      if (widget.current && window.turnstile) window.turnstile.reset(widget.current);
      cb.current?.(undefined);
    },
  }));

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !el.current) return;
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !el.current || !window.turnstile) return;
        widget.current = window.turnstile.render(el.current, {
          sitekey: TURNSTILE_SITE_KEY,
          action,
          theme: "light",
          size: "flexible",
          appearance: "always", // the box is always shown, as visible reassurance
          callback: (t: string) => cb.current?.(t),
          "expired-callback": () => cb.current?.(undefined),
          "error-callback": () => cb.current?.(undefined),
        });
      })
      .catch(() => cb.current?.(undefined));
    return () => {
      cancelled = true;
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, [action]);

  if (!TURNSTILE_SITE_KEY) {
    // A live site refuses protected forms without the bot check, so say why instead of failing silently.
    if (process.env.NODE_ENV !== "production") return null;
    return (
      <p role="alert" className="text-sm text-danger">
        The security check isn’t set up yet, so this form can’t be sent. Please contact us on WhatsApp.
      </p>
    );
  }
  return <div ref={el} className="min-h-0 empty:hidden" />;
}
