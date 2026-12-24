"use server";

import { updateTag } from "next/cache";
import { trusted } from "mongoose";
import { z } from "zod";
import { fail, guarded, parse } from "@/lib/admin/action";
import type { AdminResult } from "@/lib/admin/types";
import { objectId } from "@/lib/admin/fields";
import { TAGS } from "@/lib/catalog/tags";
import { recountRating } from "@/lib/reviews/service";
import { Review } from "@/models/Commerce";

const moderateInput = z.strictObject({
  ids: z.array(objectId).min(1).max(100),
  status: z.enum(["approved", "rejected", "spam", "pending"]),
});
const replyInput = z.strictObject({ id: objectId, body: z.string().trim().max(2000) });

/** Approve / reject / mark spam, one or many. Stars and product pages update straight away. */
export async function moderateReviewsAction(input: unknown): Promise<AdminResult> {
  return guarded("reviews:moderate", async ({ log }) => {
    const d = parse(moderateInput, input);
    const list = await Review.find({ _id: trusted({ $in: d.ids }) })
      .select("product status")
      .lean();
    if (!list.length) return fail("Those reviews no longer exist.");
    await Review.updateMany({ _id: trusted({ $in: list.map((r) => r._id) }) }, { $set: { status: d.status } });
    const products = [...new Set(list.map((r) => String(r.product)))];
    for (const pid of products) {
      const slug = await recountRating(pid);
      updateTag(TAGS.reviews(pid));
      if (slug) updateTag(TAGS.product(slug));
    }
    updateTag(TAGS.products);
    await log(`review.${d.status}`, { type: "review", id: d.ids.join(","), label: `${list.length} review(s)` });
    return {
      ok: true,
      message: `${list.length} review${list.length === 1 ? "" : "s"} ${d.status === "pending" ? "moved back to waiting" : d.status}.`,
    };
  });
}

export async function replyReviewAction(input: unknown): Promise<AdminResult> {
  return guarded("reviews:moderate", async ({ actor, log }) => {
    const d = parse(replyInput, input);
    const r = await Review.findByIdAndUpdate(
      d.id,
      d.body ? { $set: { reply: { body: d.body, by: actor.id, at: new Date() } } } : { $unset: { reply: 1 } },
      { returnDocument: "after" },
    ).lean();
    if (!r) return fail("That review no longer exists.");
    updateTag(TAGS.reviews(String(r.product)));
    await log(d.body ? "review.reply" : "review.reply.remove", { type: "review", id: d.id });
    return {
      ok: true,
      message: d.body ? "Reply saved. It shows under the review once it’s approved." : "Reply removed.",
    };
  });
}
