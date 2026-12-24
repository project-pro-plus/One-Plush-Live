import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import { NavigationForm } from "@/components/admin/content-forms";
import { PageHeader } from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { getStoreContent } from "@/lib/content/site";
import { Setting } from "@/models";

export const metadata = { title: "Menus" };

export default function NavigationPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <NavigationPageContent />
    </Suspense>
  );
}

async function NavigationPageContent() {
  await openPage("content:edit");
  const [content, s] = await Promise.all([getStoreContent(), Setting.findById("store").select("announcements").lean()]);
  return (
    <>
      <PageHeader title="Menus & announcements" />
      <NavigationForm
        initial={{
          main: content.nav.map((m) => ({
            label: m.label,
            href: m.href,
            highlight: !!m.highlight,
            columns: m.columns ?? [],
            promo: m.promo
              ? {
                  eyebrow: m.promo.eyebrow,
                  title: m.promo.title,
                  href: m.promo.href,
                  cta: m.promo.cta,
                  image: m.promo.image ?? null,
                }
              : null,
          })),
          footer: content.footer,
          announcements: s?.announcements?.length
            ? s.announcements.map((a) => ({ text: a.text ?? "", href: a.href ?? "", active: a.active !== false }))
            : content.settings.announcements.map((a) => ({ text: a.text, href: a.href ?? "", active: true })),
        }}
      />
    </>
  );
}
