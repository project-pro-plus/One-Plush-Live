"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import {
  Btn,
  Check,
  ConfirmBtn,
  Input,
  Notice,
  Select,
  TextArea,
  lines,
  useAdminAction,
} from "@/components/admin/form";
import { ImageField } from "@/components/admin/image-field";
import { RichText } from "@/components/admin/rich-text";
import { SeoFields, type SeoValue } from "@/components/admin/seo-fields";
import { Panel } from "@/components/admin/ui";
import { VideoField } from "@/components/admin/video-field";
import {
  deleteBannerAction,
  deletePostAction,
  saveBannerAction,
  saveHeroAction,
  saveHomeAction,
  saveNavigationAction,
  savePostAction,
} from "@/lib/actions/admin/content";
import { slugify } from "@/lib/admin/fields";
import type { HeroButton } from "@/lib/content/hero";
import { HOME_SECTIONS, type HomeSectionKey } from "@/lib/content/schemas";
import type { MediaAsset } from "@/lib/media/url";
import type { FooterColumn } from "@/lib/nav";

function move<T>(list: T[], i: number, d: -1 | 1): T[] {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const out = [...list];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

function SaveBar({
  pending,
  onSave,
  label = "Save",
  children,
}: {
  pending: boolean;
  onSave: () => void;
  label?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="sticky bottom-0 z-10 -mx-5 flex items-center justify-between gap-3 border-t border-line bg-cream/95 px-5 py-3 backdrop-blur sm:-mx-8 sm:px-8">
      <div className="flex gap-2">{children}</div>
      <Btn pending={pending} onClick={onSave}>
        {label}
      </Btn>
    </div>
  );
}

/* ─────────────────────────── Menus & announcements ─────────────────────────── */

export type NavigationValue = {
  main: { label: string; href: string }[];
  footer: FooterColumn[];
  announcements: { text: string; href: string; active: boolean }[];
};

export function NavigationForm({ initial }: { initial: NavigationValue }) {
  const [main, setMain] = useState(initial.main);
  const [footer, setFooter] = useState(initial.footer);
  const [ann, setAnn] = useState(initial.announcements);
  const setColumn = (i: number, patch: Partial<FooterColumn>) =>
    setFooter(footer.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const save = useAdminAction(saveNavigationAction);
  const f = save.fieldError;
  return (
    <div className="space-y-6">
      <Notice result={save.result} />
      <Panel title="Announcement bar" description="Short messages that rotate above the header. Up to 8.">
        <div className="space-y-3">
          {ann.map((a, i) => (
            <div key={i} className="grid items-end gap-3 sm:grid-cols-[1fr_16rem_auto]">
              <Input
                label="Message"
                maxLength={120}
                value={a.text}
                error={f(`announcements.${i}.text`)}
                onChange={(e) => setAnn(ann.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))}
              />
              <Input
                label="Link (optional)"
                value={a.href}
                error={f(`announcements.${i}.href`)}
                onChange={(e) => setAnn(ann.map((x, j) => (j === i ? { ...x, href: e.target.value } : x)))}
              />
              <div className="flex items-center gap-1 pb-1">
                <Check
                  label="On"
                  checked={a.active}
                  onChange={(e) => setAnn(ann.map((x, j) => (j === i ? { ...x, active: e.target.checked } : x)))}
                />
                <Btn variant="ghost" aria-label="Move up" onClick={() => setAnn(move(ann, i, -1))}>
                  <ArrowUp className="size-4" />
                </Btn>
                <Btn variant="ghost" aria-label="Remove" onClick={() => setAnn(ann.filter((_, j) => j !== i))}>
                  <Trash2 className="size-4" />
                </Btn>
              </div>
            </div>
          ))}
          {ann.length < 8 && (
            <Btn variant="outline" onClick={() => setAnn([...ann, { text: "", href: "", active: true }])}>
              <Plus className="size-3.5" /> Add message
            </Btn>
          )}
        </div>
      </Panel>

      <Panel
        title="Main menu"
        description="Change the wording and the order. Links, large menu columns and promo cards are set in the code."
      >
        <ol className="divide-y divide-line border border-line bg-white">
          {main.map((m, i) => (
            <li key={m.href} className="flex items-end gap-3 px-4 py-3">
              <span className="w-6 pb-3 text-xs text-taupe-strong tabular-nums">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <Input
                  label="Label"
                  hint={m.href}
                  maxLength={40}
                  value={m.label}
                  error={f(`main.${i}.label`)}
                  onChange={(e) => setMain(main.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                />
              </div>
              <Btn variant="ghost" aria-label={`Move ${m.label} up`} onClick={() => setMain(move(main, i, -1))}>
                <ArrowUp className="size-4" />
              </Btn>
              <Btn variant="ghost" aria-label={`Move ${m.label} down`} onClick={() => setMain(move(main, i, 1))}>
                <ArrowDown className="size-4" />
              </Btn>
            </li>
          ))}
        </ol>
      </Panel>

      <Panel
        title="Footer links"
        description="Change the wording and the order. Which links are shown, and where they go, is set in the code."
      >
        <div className="grid items-start gap-5 lg:grid-cols-3">
          {footer.map((c, i) => (
            <fieldset key={c.key} className="min-w-0 border border-line bg-white p-4">
              <legend className="sr-only">{c.title}</legend>
              <div className="flex items-end gap-1">
                <div className="min-w-0 flex-1">
                  <Input
                    label="Column title"
                    maxLength={40}
                    value={c.title}
                    error={f(`footer.${i}.title`)}
                    onChange={(e) => setColumn(i, { title: e.target.value })}
                  />
                </div>
                <Btn
                  variant="ghost"
                  aria-label={`Move column ${c.title} earlier`}
                  onClick={() => setFooter(move(footer, i, -1))}
                >
                  <ArrowUp className="size-4 lg:-rotate-90" />
                </Btn>
                <Btn
                  variant="ghost"
                  aria-label={`Move column ${c.title} later`}
                  onClick={() => setFooter(move(footer, i, 1))}
                >
                  <ArrowDown className="size-4 lg:-rotate-90" />
                </Btn>
              </div>
              <ol className="mt-4 space-y-3 border-t border-line pt-4">
                {c.links.map((l, j) => (
                  <li key={l.href} className="flex items-end gap-1">
                    <div className="min-w-0 flex-1">
                      <Input
                        label="Label"
                        hint={l.href}
                        maxLength={60}
                        value={l.label}
                        error={f(`footer.${i}.links.${j}.label`)}
                        onChange={(e) =>
                          setColumn(i, {
                            links: c.links.map((x, k) => (k === j ? { ...x, label: e.target.value } : x)),
                          })
                        }
                      />
                    </div>
                    <Btn
                      variant="ghost"
                      aria-label={`Move ${l.label} up`}
                      onClick={() => setColumn(i, { links: move(c.links, j, -1) })}
                    >
                      <ArrowUp className="size-4" />
                    </Btn>
                    <Btn
                      variant="ghost"
                      aria-label={`Move ${l.label} down`}
                      onClick={() => setColumn(i, { links: move(c.links, j, 1) })}
                    >
                      <ArrowDown className="size-4" />
                    </Btn>
                  </li>
                ))}
              </ol>
            </fieldset>
          ))}
        </div>
      </Panel>

      <SaveBar
        pending={save.pending}
        onSave={() =>
          save.run({
            main,
            footer,
            announcements: ann,
          })
        }
      />
    </div>
  );
}

/* ─────────────────────────── Home page ─────────────────────────── */

export function HomeForm({
  initial,
}: {
  initial: { sections: { key: HomeSectionKey; visible: boolean }[]; tagline: string };
}) {
  const [v, setV] = useState(initial);
  const save = useAdminAction(saveHomeAction);
  return (
    <div className="max-w-2xl space-y-6">
      <Notice result={save.result} />
      <Panel title="Tagline">
        <Input
          label="Tagline"
          hint="Used as the hero text until you save one under Banners & pop-ups → Home hero."
          value={v.tagline}
          onChange={(e) => setV({ ...v, tagline: e.target.value })}
        />
      </Panel>
      <Panel title="Sections" description="Order and show or hide the parts of the home page.">
        <ol className="divide-y divide-line border border-line bg-white">
          {v.sections.map((s, i) => (
            <li key={s.key} className="flex items-center gap-3 px-4 py-2.5">
              <span className="w-6 text-xs text-taupe-strong tabular-nums">{i + 1}</span>
              <span className={`flex-1 text-sm ${s.visible ? "" : "text-taupe line-through"}`}>
                {HOME_SECTIONS[s.key]}
              </span>
              <Check
                label="Shown"
                checked={s.visible}
                onChange={(e) =>
                  setV({
                    ...v,
                    sections: v.sections.map((x, j) => (j === i ? { ...x, visible: e.target.checked } : x)),
                  })
                }
              />
              <Btn
                variant="ghost"
                aria-label={`Move ${HOME_SECTIONS[s.key]} up`}
                onClick={() => setV({ ...v, sections: move(v.sections, i, -1) })}
              >
                <ArrowUp className="size-4" />
              </Btn>
              <Btn
                variant="ghost"
                aria-label={`Move ${HOME_SECTIONS[s.key]} down`}
                onClick={() => setV({ ...v, sections: move(v.sections, i, 1) })}
              >
                <ArrowDown className="size-4" />
              </Btn>
            </li>
          ))}
        </ol>
      </Panel>
      <SaveBar pending={save.pending} onSave={() => save.run(v)} />
    </div>
  );
}

/* ─────────────────────────── Home hero ─────────────────────────── */

export type HeroValue = {
  eyebrow: string;
  title: string;
  body: string;
  ctas: HeroButton[];
  imageDesktop: MediaAsset | null;
  imageMobile: MediaAsset | null;
  videoUrl: string;
  videoPoster: MediaAsset | null;
};

export function HeroForm({ initial }: { initial: HeroValue }) {
  const [v, setV] = useState(initial);
  const save = useAdminAction(saveHeroAction);
  const set = <K extends keyof HeroValue>(k: K, val: HeroValue[K]) => setV((p) => ({ ...p, [k]: val }));
  const f = save.fieldError;
  // Empty buttons aren’t sent, so an error’s number counts only the filled ones.
  const filled = v.ctas.filter((c) => c.label || c.href);
  const ctaError = (c: HeroButton, k: keyof HeroButton) =>
    filled.includes(c) ? f(`ctas.${filled.indexOf(c)}.${k}`) : undefined;
  return (
    <div className="max-w-3xl space-y-6">
      <Notice result={save.result} />
      <Panel title="Text" description="Stays the same while the buttons change.">
        <div className="space-y-4">
          <Input label="Small heading" value={v.eyebrow} onChange={(e) => set("eyebrow", e.target.value)} />
          <Input
            label="Hero text"
            hint="Wrap one word in *asterisks* for the italic accent."
            value={v.title}
            error={f("title")}
            onChange={(e) => set("title", e.target.value)}
          />
          <TextArea
            label="Text below (optional)"
            rows={2}
            maxLength={400}
            value={v.body}
            onChange={(e) => set("body", e.target.value)}
          />
        </div>
      </Panel>
      <Panel title="Buttons" description="Up to three. They take turns every 7 seconds; leave one empty to skip it.">
        <div className="space-y-4">
          {v.ctas.map((c, i) => {
            const change = (patch: Partial<HeroButton>) =>
              set(
                "ctas",
                v.ctas.map((x, j) => (j === i ? { ...x, ...patch } : x)),
              );
            return (
              <div key={i} className="grid gap-3 sm:grid-cols-2">
                <Input
                  label={`Button ${i + 1}`}
                  maxLength={30}
                  value={c.label}
                  error={ctaError(c, "label")}
                  onChange={(e) => change({ label: e.target.value })}
                />
                <Input
                  label="Link"
                  placeholder="/new-in"
                  value={c.href}
                  error={ctaError(c, "href")}
                  onChange={(e) => change({ href: e.target.value })}
                />
              </div>
            );
          })}
          {f("ctas") && <p className="text-xs text-danger">{f("ctas")}</p>}
        </div>
      </Panel>
      <Panel title="Background">
        <div className="space-y-6">
          <div>
            <VideoField value={v.videoUrl} error={f("videoUrl")} onChange={(x) => set("videoUrl", x)} />
            <p className="mt-1.5 text-xs text-taupe-strong">
              Fills the hero background, muted and looping. Without a video or image here, the store’s own video shows.
            </p>
          </div>
          {v.videoUrl && (
            <ImageField
              label="Video poster"
              slot="video-poster"
              value={v.videoPoster}
              onChange={(x) => set("videoPoster", x)}
            />
          )}
          <ImageField
            label="Desktop image"
            slot="hero-desktop"
            value={v.imageDesktop}
            onChange={(x) => set("imageDesktop", x)}
          />
          <ImageField
            label="Phone image"
            slot="hero-mobile"
            value={v.imageMobile}
            onChange={(x) => set("imageMobile", x)}
          />
        </div>
      </Panel>
      <SaveBar pending={save.pending} onSave={() => save.run({ ...v, ctas: filled })} label="Save hero" />
    </div>
  );
}

/* ─────────────────────────── Banners ─────────────────────────── */

export type BannerValue = {
  placement: "home_promo" | "popup";
  name: string;
  eyebrow: string;
  title: string;
  body: string;
  ctas: { label: string; href: string }[];
  imageDesktop: MediaAsset | null;
  imageMobile: MediaAsset | null;
  popup: { frequencyDays: number; delaySeconds: number; collectEmail: boolean };
  startsAt: string;
  endsAt: string;
  position: number;
  active: boolean;
};

export function BannerForm({ id, initial }: { id: string | null; initial: BannerValue }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const save = useAdminAction((x: BannerValue) => saveBannerAction(id, x));
  const del = useAdminAction((x: string) => deleteBannerAction(x), { refresh: false });
  const f = save.fieldError;
  const set = <K extends keyof BannerValue>(k: K, val: BannerValue[K]) => setV((p) => ({ ...p, [k]: val }));
  const cta = (i: number) => v.ctas[i] ?? { label: "", href: "" };
  const setCta = (i: number, patch: Partial<{ label: string; href: string }>) => {
    const list = [cta(0), cta(1)];
    list[i] = { ...list[i], ...patch };
    set("ctas", list);
  };
  return (
    <div className="space-y-6">
      <Notice result={save.result ?? del.result} />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <Panel title="Content">
            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Where"
                value={v.placement}
                onChange={(e) => set("placement", e.target.value as BannerValue["placement"])}
                disabled={!!id}
              >
                <option value="home_promo">Home promo banner</option>
                <option value="popup">Pop-up</option>
              </Select>
              <Input
                label="Name (staff only)"
                value={v.name}
                error={f("name")}
                onChange={(e) => set("name", e.target.value)}
              />
              <Input label="Small heading" value={v.eyebrow} onChange={(e) => set("eyebrow", e.target.value)} />
              <Input
                label="Title"
                hint="Wrap one word in *asterisks* for the italic accent."
                value={v.title}
                error={f("title")}
                onChange={(e) => set("title", e.target.value)}
              />
            </div>
            <TextArea
              className="mt-4"
              label="Text"
              rows={3}
              maxLength={400}
              value={v.body}
              onChange={(e) => set("body", e.target.value)}
            />
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {[0, 1].map((i) => (
                <div key={i} className="grid grid-cols-2 gap-2">
                  <Input
                    label={`Button ${i + 1}`}
                    value={cta(i).label}
                    onChange={(e) => setCta(i, { label: e.target.value })}
                  />
                  <Input
                    label="Link"
                    value={cta(i).href}
                    error={f(`ctas.${i}.href`)}
                    onChange={(e) => setCta(i, { href: e.target.value })}
                  />
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="Images">
            <div className="space-y-6">
              {v.placement === "home_promo" ? (
                <ImageField
                  label="Banner image"
                  slot="promo-banner"
                  value={v.imageDesktop}
                  onChange={(x) => set("imageDesktop", x)}
                />
              ) : (
                <ImageField
                  label="Pop-up image (optional)"
                  slot="editorial"
                  value={v.imageDesktop}
                  onChange={(x) => set("imageDesktop", x)}
                />
              )}
            </div>
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="When">
            <div className="space-y-4">
              <Check label="On" checked={v.active} onChange={(e) => set("active", e.target.checked)} />
              <Input
                label="Starts (optional)"
                type="datetime-local"
                value={v.startsAt}
                onChange={(e) => set("startsAt", e.target.value)}
              />
              <Input
                label="Ends (optional)"
                type="datetime-local"
                value={v.endsAt}
                error={f("endsAt")}
                onChange={(e) => set("endsAt", e.target.value)}
              />
              <p className="text-xs text-taupe-strong">
                Scheduled banners appear and disappear within a few minutes of these times (Sri Lanka time).
              </p>
            </div>
          </Panel>
          {v.placement === "popup" && (
            <Panel title="Pop-up">
              <div className="space-y-4">
                <Input
                  label="Show after (seconds)"
                  type="number"
                  min={0}
                  max={120}
                  value={v.popup.delaySeconds}
                  onChange={(e) => set("popup", { ...v.popup, delaySeconds: Number(e.target.value) })}
                />
                <Input
                  label="Show again after (days)"
                  type="number"
                  min={0}
                  max={365}
                  hint="0 = every visit"
                  value={v.popup.frequencyDays}
                  onChange={(e) => set("popup", { ...v.popup, frequencyDays: Number(e.target.value) })}
                />
                <Check
                  label="Ask for an email (newsletter)"
                  checked={v.popup.collectEmail}
                  onChange={(e) => set("popup", { ...v.popup, collectEmail: e.target.checked })}
                />
              </div>
            </Panel>
          )}
        </div>
      </div>
      <SaveBar
        pending={save.pending}
        onSave={() =>
          save.run(
            {
              ...v,
              ctas: v.ctas.filter((c) => c.label || c.href),
              startsAt: v.startsAt ? new Date(`${v.startsAt}:00+05:30`).toISOString() : "",
              endsAt: v.endsAt ? new Date(`${v.endsAt}:00+05:30`).toISOString() : "",
            },
            (r) => r.ok && !id && r.data && router.replace(`/admin/content/banners/${r.data.id}`),
          )
        }
      >
        {id && (
          <ConfirmBtn
            variant="danger"
            pending={del.pending}
            question="Delete this banner?"
            onConfirm={() => del.run(id, (r) => r.ok && router.replace("/admin/content/banners"))}
          >
            Delete
          </ConfirmBtn>
        )}
      </SaveBar>
    </div>
  );
}

/* ─────────────────────────── Journal ─────────────────────────── */

export type PostValue = {
  slug: string;
  title: string;
  excerpt: string;
  cover: MediaAsset | null;
  body: string;
  tags: string;
  relatedProducts: string;
  status: "draft" | "published";
  publishedAt: string;
  seo: SeoValue;
};

export function PostForm({ id, initial }: { id: string | null; initial: PostValue }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(!!id);
  const save = useAdminAction((x: unknown) => savePostAction(id, x));
  const del = useAdminAction((x: string) => deletePostAction(x), { refresh: false });
  const f = save.fieldError;
  return (
    <div className="space-y-6">
      <Notice result={save.result ?? del.result} />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          <Panel title="Article">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                className="sm:col-span-2"
                label="Title"
                value={v.title}
                error={f("title")}
                onChange={(e) =>
                  setV((p) => ({ ...p, title: e.target.value, slug: slugTouched ? p.slug : slugify(e.target.value) }))
                }
              />
              <Input
                label="Address"
                hint={`/journal/${v.slug || "…"}`}
                value={v.slug}
                error={f("slug")}
                onChange={(e) => (setSlugTouched(true), setV({ ...v, slug: e.target.value }))}
              />
              <Input
                label="Tags"
                hint="Comma separated"
                value={v.tags}
                onChange={(e) => setV({ ...v, tags: e.target.value })}
              />
            </div>
            <TextArea
              className="mt-4"
              label="Summary"
              hint="Shown on the journal page and in Google."
              rows={2}
              maxLength={300}
              value={v.excerpt}
              onChange={(e) => setV({ ...v, excerpt: e.target.value })}
            />
            <div className="mt-4">
              <RichText
                label="Article"
                value={v.body}
                onChange={(h) => setV((p) => ({ ...p, body: h }))}
                minHeight="24rem"
              />
            </div>
          </Panel>
          <Panel title="Products in this article">
            <TextArea
              label="Products"
              hint="One per line: paste the product page link or its address."
              rows={5}
              value={v.relatedProducts}
              error={f("relatedProducts")}
              onChange={(e) => setV({ ...v, relatedProducts: e.target.value })}
            />
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="Status">
            <div className="space-y-4">
              <Select
                label="Status"
                value={v.status}
                onChange={(e) => setV({ ...v, status: e.target.value as PostValue["status"] })}
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </Select>
              <Input
                label="Publish date"
                type="date"
                hint="Empty = today when published"
                value={v.publishedAt}
                onChange={(e) => setV({ ...v, publishedAt: e.target.value })}
              />
            </div>
          </Panel>
          <Panel title="Cover">
            <ImageField
              label="Cover image"
              slot="post-cover"
              value={v.cover}
              onChange={(x) => setV({ ...v, cover: x })}
            />
          </Panel>
          <Panel title="Search engines">
            <SeoFields value={v.seo} onChange={(x) => setV({ ...v, seo: x })} />
          </Panel>
        </div>
      </div>
      <SaveBar
        pending={save.pending}
        onSave={() =>
          save.run(
            {
              ...v,
              tags: v.tags
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean),
              relatedProducts: lines(v.relatedProducts).map((l) => l.replace(/^.*\/p\//, "").replace(/[?#].*$/, "")),
              publishedAt: v.publishedAt ? new Date(`${v.publishedAt}T09:00:00+05:30`).toISOString() : "",
            },
            (r) => r.ok && !id && r.data && router.replace(`/admin/content/journal/${r.data.id}`),
          )
        }
      >
        {id && (
          <ConfirmBtn
            variant="danger"
            pending={del.pending}
            question="Delete this article?"
            onConfirm={() => del.run(id, (r) => r.ok && router.replace("/admin/content/journal"))}
          >
            Delete
          </ConfirmBtn>
        )}
      </SaveBar>
    </div>
  );
}
