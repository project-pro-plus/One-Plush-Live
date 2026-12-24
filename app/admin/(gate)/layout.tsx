import { Logo } from "@/components/brand/logo";

/** Minimal frame for the admin sign-in steps. */
export default function AdminGateLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-10 flex justify-center">
          <Logo tone="dark" eager className="h-10 w-auto" />
        </div>
        <div className="border border-line bg-white p-6 sm:p-8">{children}</div>
        <p className="mt-6 text-center text-xs text-taupe-strong">Staff only. Every sign-in is recorded.</p>
      </div>
    </main>
  );
}
