import { WhatsAppIcon } from "@/components/brand/icons";

/**
 * Floating WhatsApp concierge button (bottom-right). Hidden on pages marked with
 * `data-no-concierge` (product pages: they have their own WhatsApp link, and the
 * button would sit on top of "Add to bag").
 */
export function WhatsAppButton({ href }: { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with our beauty concierge on WhatsApp (opens in a new tab)"
      className="group fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex h-12 items-center gap-2 rounded-full bg-ink pr-4 pl-3.5 text-cream shadow-[0_12px_30px_-10px_rgb(26_23_21/0.5)] transition-transform duration-500 ease-[var(--ease-lux)] hover:-translate-y-0.5 sm:right-6 sm:bottom-6 [body:has([data-no-concierge])_&]:hidden"
    >
      <WhatsAppIcon className="size-5" />
      <span className="text-[0.65rem] font-medium tracking-[0.16em] uppercase max-sm:sr-only">Concierge</span>
    </a>
  );
}
