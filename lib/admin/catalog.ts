import "server-only";
import { trusted, type Types } from "mongoose";
import { HttpError } from "@/lib/security/http";
import { Category, Product } from "@/models";

type Cat = {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  parent?: Types.ObjectId | null;
  path: string;
  level: number;
};

/**
 * Category paths ("skincare/serums") are stored on categories and products for fast
 * listings. After any change to the tree they are worked out again from the parents.
 */
export async function rebuildCategoryPaths(): Promise<void> {
  const cats = (await Category.find().select("name slug parent path level ancestors").lean()) as unknown as Cat[];
  const byId = new Map(cats.map((c) => [String(c._id), c]));
  const chain = (c: Cat): Cat[] => {
    const out: Cat[] = [];
    let cur: Cat | undefined = c;
    while (cur && out.length < 6) {
      out.unshift(cur);
      cur = cur.parent ? byId.get(String(cur.parent)) : undefined;
    }
    return out;
  };
  const pathOf = new Map<string, string[]>(); // id → its path and every parent path
  const ops = cats.flatMap((c) => {
    const ch = chain(c);
    const paths = ch.map((_, i) =>
      ch
        .slice(0, i + 1)
        .map((x) => x.slug)
        .join("/"),
    );
    pathOf.set(String(c._id), paths);
    const path = paths.at(-1)!;
    const ancestors = ch.slice(0, -1).map((a, i) => ({ _id: a._id, name: a.name, slug: a.slug, path: paths[i] }));
    return [
      {
        updateOne: {
          filter: { _id: c._id },
          update: { $set: { path: `~${String(c._id)}`, ancestors, level: ch.length - 1 } },
        },
      },
      { updateOne: { filter: { _id: c._id }, update: { $set: { path } } } },
    ];
  });
  // Two passes so that swapping two names never trips the unique index on the way.
  if (ops.length) {
    await Category.bulkWrite(ops.filter((_, i) => i % 2 === 0));
    await Category.bulkWrite(ops.filter((_, i) => i % 2 === 1));
  }
  const products = await Product.find().select("categories categoryPaths").lean();
  const writes = products.flatMap((p) => {
    const next = [...new Set(p.categories.flatMap((id) => pathOf.get(String(id)) ?? []))].sort();
    const now = [...(p.categoryPaths ?? [])].sort();
    return next.join("|") === now.join("|")
      ? []
      : [{ updateOne: { filter: { _id: p._id }, update: { $set: { categoryPaths: next } } } }];
  });
  if (writes.length) await Product.bulkWrite(writes);
}

/** A category can't be moved under itself or one of its own sub-categories. */
export async function assertNoLoop(id: string | null, parent: string | null) {
  if (!id || !parent) return;
  let cur: string | null = parent;
  for (let i = 0; cur && i < 8; i++) {
    if (cur === id) throw new HttpError(400, "A category can’t sit inside itself.");
    const c: { parent?: Types.ObjectId | null } | null = await Category.findById(cur).select("parent").lean();
    cur = c?.parent ? String(c.parent) : null;
  }
}

/** Categories as an indented list for pickers: "Skincare › Serums". */
export async function categoryOptions(): Promise<{ id: string; label: string; path: string; level: number }[]> {
  const cats = await Category.find().sort({ path: 1 }).select("name path level ancestors").lean();
  return cats.map((c) => ({
    id: String(c._id),
    label: [...(c.ancestors ?? []).map((a) => a.name), c.name].join(" › "),
    path: c.path,
    level: c.level,
  }));
}

export async function productCount(filter: Record<string, unknown>) {
  return Product.countDocuments(filter);
}

export const idsIn = (ids: string[]) => trusted({ $in: ids });
