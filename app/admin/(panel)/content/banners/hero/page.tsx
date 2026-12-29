import { Suspense } from "react";
import { HeroForm } from "@/components/admin/content-forms";
import { PageHeader, PageLoading } from "@/components/admin/ui";
import { img, openPage } from "@/lib/admin/load";
import { heroButtons } from "@/lib/content/hero";
import { getStoreContent } from "@/lib/content/site";
import { Banner } from "@/models";

export const metadata = { title: "Home hero" };

export default function HeroPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <HeroPageContent />
    </Suspense>
  );
}

async function HeroPageContent() {
  await openPage("content:edit");
  const slides = await Banner.find({ placement: "hero", active: true }).sort({ position: 1, createdAt: 1 }).lean();
  const b = slides[0];
  const ctas = heroButtons(
    slides.map((s) => ({ ctas: (s.ctas ?? []).map((c) => ({ label: c.label ?? "", href: c.href ?? "" })) })),
  );
  return (
    <>
      <PageHeader
        title="Home hero"
        description="One text over the background video. The three buttons take turns under it."
        back={{ href: "/admin/content/banners", label: "Banners" }}
      />
      <HeroForm
        initial={{
          eyebrow: b?.eyebrow ?? "",
          title: b?.title || (await getStoreContent()).settings.tagline,
          body: b?.body ?? "",
          ctas: [0, 1, 2].map((i) => ctas[i] ?? { label: "", href: "" }),
          imageDesktop: img(b?.imageDesktop),
          imageMobile: img(b?.imageMobile),
          videoUrl: b?.video?.url ?? "",
          videoPoster: img(b?.video?.poster),
        }}
      />
    </>
  );
}
