import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import { notFound, redirect } from "next/navigation";
import { BannerForm } from "@/components/admin/content-forms";
import { PageHeader } from "@/components/admin/ui";
import { idParam, img, openPage } from "@/lib/admin/load";
import { Banner } from "@/models";

export const metadata = { title: "Banner" };

/** A date as the "2026-12-24T09:00" a datetime-local field wants, in Sri Lanka time. */
const local = (d: Date | null | undefined) => (d ? new Date(+d + 330 * 60_000).toISOString().slice(0, 16) : "");

export default function BannerPage(props: PageProps<"/admin/content/banners/[id]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <BannerPageContent {...props} />
    </Suspense>
  );
}

async function BannerPageContent({ params, searchParams }: PageProps<"/admin/content/banners/[id]">) {
  await openPage("content:edit");
  const id = idParam((await params).id);
  const b = id ? await Banner.findById(id).lean() : null;
  if (id && !b) notFound();
  if (b?.placement === "hero") redirect("/admin/content/banners/hero");
  const placement = (b?.placement ?? (await searchParams).placement) as string;
  return (
    <>
      <PageHeader title={b?.name ?? "New banner"} back={{ href: "/admin/content/banners", label: "Banners" }} />
      <BannerForm
        id={id}
        initial={{
          placement: placement === "popup" ? "popup" : "home_promo",
          name: b?.name ?? "",
          eyebrow: b?.eyebrow ?? "",
          title: b?.title ?? "",
          body: b?.body ?? "",
          ctas: (b?.ctas ?? []).map((c) => ({ label: c.label ?? "", href: c.href ?? "" })),
          imageDesktop: img(b?.imageDesktop),
          imageMobile: img(b?.imageMobile),
          popup: {
            frequencyDays: b?.popup?.frequencyDays ?? 7,
            delaySeconds: b?.popup?.delaySeconds ?? 8,
            collectEmail: b?.popup?.collectEmail ?? true,
          },
          startsAt: local(b?.startsAt),
          endsAt: local(b?.endsAt),
          position: b?.position ?? 0,
          active: b?.active ?? true,
        }}
      />
    </>
  );
}
