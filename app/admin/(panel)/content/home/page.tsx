import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import { HomeForm } from "@/components/admin/content-forms";
import { PageHeader } from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { getSiteSettings } from "@/lib/config/site";
import { DEFAULT_HOME, type HomeSectionKey } from "@/lib/content/schemas";
import { Setting } from "@/models";

export const metadata = { title: "Home page" };

export default function HomeContentPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <HomeContentPageContent />
    </Suspense>
  );
}

async function HomeContentPageContent() {
  await openPage("content:edit");
  const s = await Setting.findById("store").select("homeSections branding").lean();
  const saved = (s?.homeSections ?? [])
    .filter((h) => DEFAULT_HOME.includes(h.key as HomeSectionKey))
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const sections = [
    ...saved.map((h) => ({ key: h.key as HomeSectionKey, visible: h.visible !== false })),
    ...DEFAULT_HOME.filter((k) => !saved.some((h) => h.key === k)).map((key) => ({ key, visible: true })),
  ];
  return (
    <>
      <PageHeader title="Home page" description="Hero slides and promo banners are edited under Banners & pop-ups." />
      <HomeForm initial={{ sections, tagline: s?.branding?.tagline || getSiteSettings().tagline }} />
    </>
  );
}
