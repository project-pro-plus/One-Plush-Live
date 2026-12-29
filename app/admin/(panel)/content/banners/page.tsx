import { Suspense } from "react";
import { PageLoading } from "@/components/admin/ui";
import { trusted } from "mongoose";
import Link from "next/link";
import { BannerMove } from "@/components/admin/banner-move";
import { Badge, ButtonLink, Empty, PageHeader, Panel, Table, td, when } from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { heroButtons } from "@/lib/content/hero";
import { BANNER_PLACEMENTS } from "@/lib/content/schemas";
import { getStoreContent } from "@/lib/content/site";
import { Banner } from "@/models";

export const metadata = { title: "Banners" };

export default function BannersPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <BannersPageContent />
    </Suspense>
  );
}

async function BannersPageContent() {
  await openPage("content:edit");
  const all = await Banner.find({ placement: trusted({ $in: Object.keys(BANNER_PLACEMENTS) }) as never })
    .sort({ position: 1, createdAt: 1 })
    .lean();
  const slides = await Banner.find({ placement: "hero", active: true }).sort({ position: 1, createdAt: 1 }).lean();
  const hero = slides[0];
  const { tagline } = (await getStoreContent()).settings;
  const buttons = heroButtons(
    slides.map((s) => ({ ctas: (s.ctas ?? []).map((c) => ({ label: c.label ?? "", href: c.href ?? "" })) })),
  );
  const now = new Date();
  return (
    <>
      <PageHeader
        title="Banners & pop-ups"
        description="The home page hero, promo banners and pop-ups."
        actions={<ButtonLink href="/admin/content/banners/new">Add banner</ButtonLink>}
      />
      <div className="space-y-6">
        <Panel
          title="Home hero"
          aside={
            <ButtonLink href="/admin/content/banners/hero" variant="outline">
              Edit hero
            </ButtonLink>
          }
        >
          <p className="font-serif text-2xl font-light">{(hero?.title || tagline).replace(/\*/g, "")}</p>
          <p className="mt-2 text-sm text-taupe-strong">
            {buttons.length ? `Buttons: ${buttons.map((c) => c.label).join(" · ")}` : "No buttons yet."}
          </p>
        </Panel>
        {(Object.entries(BANNER_PLACEMENTS) as [keyof typeof BANNER_PLACEMENTS, string][]).map(([placement, label]) => {
          const list = all.filter((b) => b.placement === placement);
          return (
            <Panel key={placement} title={label}>
              {list.length ? (
                <Table head={["Name", "Title", "Dates", "Status", ""]}>
                  {list.map((b) => {
                    const live = b.active && (!b.startsAt || b.startsAt <= now) && (!b.endsAt || b.endsAt > now);
                    return (
                      <tr key={String(b._id)}>
                        <td className={td}>
                          <Link href={`/admin/content/banners/${b._id}`} className="font-medium hover:underline">
                            {b.name}
                          </Link>
                        </td>
                        <td className={td}>{b.title?.replace(/\*/g, "") || "—"}</td>
                        <td className={`${td} text-xs`}>
                          {b.startsAt || b.endsAt ? `${when(b.startsAt)} → ${when(b.endsAt)}` : "Always"}
                        </td>
                        <td className={td}>
                          {live ? (
                            <Badge tone="good">Showing</Badge>
                          ) : b.active ? (
                            <Badge tone="warn">Scheduled</Badge>
                          ) : (
                            <Badge>Off</Badge>
                          )}
                        </td>
                        <td className={td}>
                          <BannerMove id={String(b._id)} />
                        </td>
                      </tr>
                    );
                  })}
                </Table>
              ) : (
                <Empty>None yet.</Empty>
              )}
            </Panel>
          );
        })}
      </div>
    </>
  );
}
