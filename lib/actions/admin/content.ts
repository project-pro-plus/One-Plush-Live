"use server";

import { updateTag } from "next/cache";
import { trusted } from "mongoose";
import { fail, guarded, parse, setOrUnset, snapshot } from "@/lib/admin/action";
import { objectId, toImageRef } from "@/lib/admin/fields";
import { cleanHtml } from "@/lib/admin/html";
import type { AdminResult } from "@/lib/admin/types";
import { TAGS } from "@/lib/catalog/tags";
import { bannerInput, heroInput, homeInput, navigationInput, postInput } from "@/lib/content/schemas";
import { arrangeFooter, arrangeMenu } from "@/lib/nav";
import { HttpError } from "@/lib/security/http";
import { Banner, Post, Product, Setting } from "@/models";

const seoOf = (s: { title: string; description: string; noindex: boolean }) => ({
  title: s.title || undefined,
  description: s.description || undefined,
  noindex: s.noindex,
});
const idOrNull = (id: unknown) => (id == null ? null : parse(objectId, id));

export async function saveNavigationAction(input: unknown): Promise<AdminResult> {
  return guarded("content:edit", async ({ log }) => {
    const d = parse(navigationInput, input);
    const menus = {
      // Only wording and order are kept; everything else about the menus lives in lib/nav.ts.
      main: arrangeMenu(d.main).map((m) => ({ label: m.label, href: m.href })),
      footer: arrangeFooter(d.footer),
    };
    const before = await Setting.findById("store").select("menus announcements").lean();
    await Setting.updateOne(
      { _id: "store" },
      { $set: { menus, announcements: d.announcements.map((a) => ({ ...a, href: a.href || undefined })) } },
      { upsert: true },
    );
    await log(
      "content.navigation",
      { type: "setting", id: "store", label: "Menus & announcements" },
      { before: snapshot(before), after: snapshot({ menus, announcements: d.announcements }) },
    );
    updateTag(TAGS.settings);
    return { ok: true, message: "Menus saved. The store shows them now." };
  });
}

export async function saveHomeAction(input: unknown): Promise<AdminResult> {
  return guarded("content:edit", async ({ log }) => {
    const d = parse(homeInput, input);
    const homeSections = d.sections.map((s, i) => ({ ...s, position: i }));
    await Setting.updateOne(
      { _id: "store" },
      { $set: { homeSections, "branding.tagline": d.tagline } },
      { upsert: true },
    );
    await log("content.home", { type: "setting", id: "store", label: "Home page" }, { after: snapshot(d) });
    updateTag(TAGS.settings);
    return { ok: true, message: "Home page saved." };
  });
}

/** Saves the one home hero. Slides left over from the old slider are switched off, not deleted. */
export async function saveHeroAction(input: unknown): Promise<AdminResult> {
  return guarded("content:edit", async ({ log }) => {
    const d = parse(heroInput, input);
    const values = {
      placement: "hero" as const,
      name: "Home hero",
      eyebrow: d.eyebrow || undefined,
      title: d.title,
      body: d.body || undefined,
      ctas: d.ctas,
      imageDesktop: toImageRef(d.imageDesktop),
      imageMobile: toImageRef(d.imageMobile),
      video: d.videoUrl ? { url: d.videoUrl, poster: toImageRef(d.videoPoster) } : undefined,
      startsAt: undefined,
      endsAt: undefined,
      position: 0,
      active: true,
    };
    // The same one the editor opened: the first slide that is on.
    const before = await Banner.findOne({ placement: "hero", active: true }).sort({ position: 1, createdAt: 1 }).lean();
    const saved = before
      ? await Banner.findByIdAndUpdate(before._id, setOrUnset(values), { returnDocument: "after", runValidators: true })
      : await Banner.create(values);
    if (!saved) throw new HttpError(409, "The hero was changed by someone else. Reload the page and try again.");
    await Banner.updateMany({ placement: "hero", _id: trusted({ $ne: saved._id }) }, { $set: { active: false } });
    await log(
      "banner.hero",
      { type: "banner", id: String(saved._id), label: "Home hero" },
      { before: snapshot(before), after: snapshot(values) },
    );
    updateTag(TAGS.content);
    return { ok: true, message: "Hero saved. The home page shows it now." };
  });
}

export async function saveBannerAction(id: string | null, input: unknown): Promise<AdminResult<{ id: string }>> {
  return guarded("content:edit", async ({ log }) => {
    const d = parse(bannerInput, input);
    if (d.startsAt && d.endsAt && d.endsAt <= d.startsAt)
      return fail("The end must be after the start.", { endsAt: "Must be after the start" });
    const values = {
      placement: d.placement,
      name: d.name,
      eyebrow: d.eyebrow || undefined,
      title: d.title || undefined,
      body: d.body || undefined,
      ctas: d.ctas,
      imageDesktop: toImageRef(d.imageDesktop),
      imageMobile: toImageRef(d.imageMobile),
      popup: d.placement === "popup" ? d.popup : undefined,
      startsAt: d.startsAt ?? undefined,
      endsAt: d.endsAt ?? undefined,
      position: d.position,
      active: d.active,
    };
    const key = idOrNull(id);
    const before = key ? await Banner.findById(key).lean() : null;
    if (key && !before) throw new HttpError(404, "That banner no longer exists.");
    const saved = key
      ? await Banner.findByIdAndUpdate(key, setOrUnset(values), { returnDocument: "after", runValidators: true })
      : await Banner.create(values);
    await log(
      key ? "banner.update" : "banner.create",
      { type: "banner", id: String(saved!._id), label: d.name },
      { before: snapshot(before), after: snapshot(values) },
    );
    updateTag(TAGS.content);
    return { ok: true, data: { id: String(saved!._id) } };
  });
}

export async function deleteBannerAction(id: string): Promise<AdminResult> {
  return guarded("content:edit", async ({ log }) => {
    const b = await Banner.findByIdAndDelete(parse(objectId, id)).lean();
    await log("banner.delete", { type: "banner", id, label: b?.name }, { before: snapshot(b) });
    updateTag(TAGS.content);
    return { ok: true, message: "Banner deleted." };
  });
}

/** Moves a banner up or down among the others in its placement. */
export async function moveBannerAction(id: string, dir: -1 | 1): Promise<AdminResult> {
  return guarded("content:edit", async () => {
    const b = await Banner.findById(parse(objectId, id)).lean();
    if (!b) throw new HttpError(404, "That banner no longer exists.");
    const list = await Banner.find({ placement: b.placement }).sort({ position: 1, createdAt: 1 }).select("_id").lean();
    const i = list.findIndex((x) => String(x._id) === id);
    const j = i + (dir === 1 ? 1 : -1);
    if (j < 0 || j >= list.length) return { ok: true };
    [list[i], list[j]] = [list[j], list[i]];
    await Banner.bulkWrite(
      list.map((x, n) => ({ updateOne: { filter: { _id: x._id }, update: { $set: { position: n } } } })),
    );
    updateTag(TAGS.content);
    return { ok: true };
  });
}

export async function savePostAction(id: string | null, input: unknown): Promise<AdminResult<{ id: string }>> {
  return guarded("content:edit", async ({ actor, log }) => {
    const d = parse(postInput, input);
    const products = d.relatedProducts.length
      ? await Product.find({ slug: trusted({ $in: d.relatedProducts }) })
          .select("slug")
          .lean()
      : [];
    const missing = d.relatedProducts.filter((s) => !products.some((p) => p.slug === s));
    if (missing.length)
      return {
        ok: false,
        error: `Unknown product: ${missing.slice(0, 3).join(", ")}`,
        fields: { relatedProducts: "Check the product addresses" },
      };
    const key = idOrNull(id);
    const before = key ? await Post.findById(key).lean() : null;
    if (key && !before) throw new HttpError(404, "That article no longer exists.");
    const values = {
      slug: d.slug,
      title: d.title,
      excerpt: d.excerpt || undefined,
      cover: toImageRef(d.cover),
      body: cleanHtml(d.body),
      tags: d.tags,
      relatedProducts: d.relatedProducts.map((s) => products.find((p) => p.slug === s)!._id),
      status: d.status,
      publishedAt:
        d.status === "published" ? (d.publishedAt ?? before?.publishedAt ?? new Date()) : (d.publishedAt ?? undefined),
      seo: seoOf(d.seo),
      author: before?.author ?? actor.id,
    };
    const saved = key
      ? await Post.findByIdAndUpdate(key, setOrUnset(values), { returnDocument: "after", runValidators: true })
      : await Post.create(values);
    await log(
      key ? "post.update" : "post.create",
      { type: "post", id: String(saved!._id), label: d.title },
      { before: snapshot(before), after: snapshot(values) },
    );
    updateTag(TAGS.posts);
    return {
      ok: true,
      message: d.status === "published" ? "Saved and live." : "Saved as a draft.",
      data: { id: String(saved!._id) },
    };
  });
}

export async function deletePostAction(id: string): Promise<AdminResult> {
  return guarded("content:edit", async ({ log }) => {
    const p = await Post.findByIdAndDelete(parse(objectId, id)).lean();
    await log("post.delete", { type: "post", id, label: p?.title }, { before: snapshot(p) });
    updateTag(TAGS.posts);
    return { ok: true, message: "Article deleted." };
  });
}
