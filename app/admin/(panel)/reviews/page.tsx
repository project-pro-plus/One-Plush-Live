import { Suspense } from "react";
import Link from "next/link";
import { trusted } from "mongoose";
import { ReviewTable } from "@/components/admin/review-table";
import { Empty, PageHeader, PageLoading, Pager, one, pageOf, when } from "@/components/admin/ui";
import { openPage } from "@/lib/admin/load";
import { Review } from "@/models/Commerce";
import { Product } from "@/models/Product";
import { User } from "@/models/User";

export const metadata = { title: "Reviews" };

const TABS = [
  ["pending", "Waiting"],
  ["approved", "Approved"],
  ["rejected", "Rejected"],
  ["spam", "Spam"],
] as const;

export default function ReviewsPage(props: PageProps<"/admin/reviews">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ searchParams }: PageProps<"/admin/reviews">) {
  await openPage("reviews:moderate");
  const sp = await searchParams;
  const status = (TABS.find(([k]) => k === one(sp.status))?.[0] ?? "pending") as (typeof TABS)[number][0];
  const page = pageOf(sp.page);
  const per = 50;
  const [list, total, counts] = await Promise.all([
    Review.find({ status })
      .sort({ createdAt: -1 })
      .skip((page - 1) * per)
      .limit(per)
      .lean(),
    Review.countDocuments({ status }),
    Review.aggregate<{ _id: string; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
  ]);
  const [products, users] = await Promise.all([
    Product.find({ _id: trusted({ $in: list.map((r) => r.product) }) })
      .select("title brandName slug")
      .lean(),
    User.find({ _id: trusted({ $in: list.map((r) => r.user) }) })
      .select("email")
      .lean(),
  ]);
  const pMap = new Map(products.map((p) => [String(p._id), p]));
  const uMap = new Map(users.map((u) => [String(u._id), u.email]));
  const n = Object.fromEntries(counts.map((c) => [c._id, c.n]));
  return (
    <>
      <PageHeader
        title="Reviews"
        description="New reviews wait here until approved. Approved reviews show on the product page and count towards its stars."
      />
      <nav aria-label="Review status" className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map(([k, label]) => (
          <Link
            key={k}
            href={`/admin/reviews?status=${k}`}
            aria-current={k === status ? "page" : undefined}
            className={`shrink-0 px-4 py-2.5 text-sm hover:bg-sand ${k === status ? "border-b-2 border-ink font-medium" : ""}`}
          >
            {label} ({n[k] ?? 0})
          </Link>
        ))}
      </nav>
      {list.length ? (
        <ReviewTable
          rows={list.map((r) => {
            const p = pMap.get(String(r.product));
            return {
              id: String(r._id),
              product: p ? `${p.brandName} ${p.title}` : "Deleted product",
              productHref: p ? `/p/${p.slug}#reviews` : null,
              author: r.authorName,
              email: uMap.get(String(r.user)) ?? "—",
              rating: r.rating,
              title: r.title ?? "",
              body: r.body,
              verified: !!r.verifiedPurchase,
              status: r.status,
              reply: r.reply?.body ?? "",
              at: when(r.createdAt ?? new Date()),
            };
          })}
        />
      ) : (
        <Empty>Nothing here.</Empty>
      )}
      <Pager page={page} pages={Math.ceil(total / per)} params={sp} path="/admin/reviews" />
    </>
  );
}
