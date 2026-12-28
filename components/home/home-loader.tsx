"use client";

import { useSyncExternalStore } from "react";
import { cn } from "cn";
import { Logo } from "@/components/brand/logo";

/** Shown at least this long after the visit starts, so it never just flickers. */
const MIN_MS = 900;
/** Slow pictures further down must not keep the visitor waiting. */
const MAX_MS = 3500;

let ready = false;

function subscribe(notify: () => void) {
  if (ready) return () => {};
  const finish = () => {
    ready = true;
    notify();
  };
  let timer = window.setTimeout(finish, Math.max(0, MAX_MS - performance.now()));
  const loaded = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(finish, Math.max(0, MIN_MS - performance.now()));
  };
  if (document.readyState === "complete") loaded();
  else window.addEventListener("load", loaded, { once: true });
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener("load", loaded);
  };
}

// Coming from another page of the store, everything is loaded already: no loader.
const isReady = () => ready || (document.readyState === "complete" && performance.now() > MIN_MS);

/**
 * Logo screen over the home page while it first loads. It is part of the page's HTML, so it shows
 * before any script runs; if scripts fail, the CSS in globals.css (.home-loader) hides it anyway.
 */
export function HomeLoader() {
  const done = useSyncExternalStore(subscribe, isReady, () => false);
  return (
    <div
      aria-hidden="true"
      className={cn(
        "home-loader fixed inset-0 z-[200] flex flex-col items-center justify-center gap-8 bg-cream transition-[opacity,visibility] duration-700 ease-lux",
        done && "pointer-events-none invisible opacity-0",
      )}
    >
      <Logo tone="dark" eager className="h-20 animate-fade-up sm:h-24" />
      <span className="relative block h-px w-40 overflow-hidden bg-line">
        <span className={cn("absolute inset-y-0 left-0 w-1/2 bg-champagne", !done && "animate-loader-line")} />
      </span>
    </div>
  );
}
