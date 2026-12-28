import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { trusted } from "mongoose";
import { richOrPlain } from "@/lib/admin/html";
import { TAGS } from "@/lib/catalog/tags";
import { DEFAULT_PAGES, defaultPage } from "@/lib/content/default-pages";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { toAsset, type ImageRef } from "@/lib/media/ref";
import type { MediaAsset } from "@/lib/media/url";
import { Page, Post, Product } from "@/models";

export type ContentPage = {
  slug: string;
  title: string;
  body: string;
  faqs: { q: string; a: string }[];
  description: string;
  noindex: boolean;
  updatedAt: string | null;
};

/** The page text from the code, unless the database holds a published version from before pages became view only. */
export async function getContentPage(slug: string): Promise<ContentPage | null> {
  "use cache";
  cacheTag(TAGS.pages);
  cacheLife("days");
  const d = defaultPage(slug);
  let p = null;
  if (isDbConfigured() && /^[a-z0-9-]{1,100}$/.test(slug)) {
    await connectDb();
    p = await Page.findOne({ slug, status: "published" }).lean();
  }
  if (p)
    return {
      slug,
      title: p.title,
      body: richOrPlain(p.body),
      faqs: (p.faqs ?? []).filter((f) => f.q && f.a).map((f) => ({ q: f.q!, a: f.a! })),
      description: p.seo?.description || d?.description || "",
      noindex: !!p.seo?.noindex,
      updatedAt: p.updatedAt?.toISOString() ?? null,
    };
  return d
    ? {
        slug,
        title: d.title,
        body: d.body,
        faqs: d.faqs ?? [],
        description: d.description,
        noindex: false,
        updatedAt: null,
      }
    : null;
}

export async function contentPageSlugs(): Promise<string[]> {
  "use cache";
  cacheTag(TAGS.pages);
  cacheLife("days");
  const slugs = new Set(DEFAULT_PAGES.map((p) => p.slug));
  if (isDbConfigured()) {
    await connectDb();
    for (const p of await Page.find({ status: "published" }).select("slug").lean()) slugs.add(p.slug);
  }
  return [...slugs];
}

export type PostCard = {
  slug: string;
  title: string;
  excerpt: string;
  cover: MediaAsset | null;
  publishedAt: string;
  tags: string[];
};
export type PostFull = PostCard & { body: string; products: string[]; description: string; noindex: boolean };

/** Published journal articles, newest first (articles dated in the future wait until then, within minutes). */
export async function getPosts(): Promise<PostCard[]> {
  "use cache";
  cacheTag(TAGS.posts);
  cacheLife("minutes");
  if (!isDbConfigured()) return [];
  await connectDb();
  const posts = await Post.find({ status: "published", publishedAt: trusted({ $lte: new Date() }) })
    .sort({ publishedAt: -1 })
    .limit(100)
    .select("slug title excerpt cover publishedAt tags")
    .lean();
  return posts.map((p) => ({
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt ?? "",
    cover: toAsset(p.cover as ImageRef | undefined),
    publishedAt: (p.publishedAt ?? new Date()).toISOString(),
    tags: p.tags ?? [],
  }));
}

export async function getPost(slug: string): Promise<PostFull | null> {
  "use cache";
  cacheTag(TAGS.posts);
  cacheLife("minutes");
  if (!isDbConfigured() || !/^[a-z0-9-]{1,100}$/.test(slug)) return null;
  await connectDb();
  const p = await Post.findOne({ slug, status: "published", publishedAt: trusted({ $lte: new Date() }) }).lean();
  if (!p) return null;
  const products = p.relatedProducts?.length
    ? await Product.find({ _id: trusted({ $in: p.relatedProducts }), status: "active" })
        .select("slug")
        .lean()
    : [];
  return {
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt ?? "",
    cover: toAsset(p.cover as ImageRef | undefined),
    publishedAt: (p.publishedAt ?? new Date()).toISOString(),
    tags: p.tags ?? [],
    body: richOrPlain(p.body),
    products: p.relatedProducts
      .map((id) => products.find((x) => String(x._id) === String(id))?.slug)
      .filter((s): s is string => !!s),
    description: p.seo?.description || p.excerpt || "",
    noindex: !!p.seo?.noindex,
  };
}
