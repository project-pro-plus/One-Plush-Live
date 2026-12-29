"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { cn } from "cn";
import { Btn, Notice, useAdminAction } from "@/components/admin/form";
import { Badge, Table, td } from "@/components/admin/ui";
import { control } from "@/components/admin/ui-classes";
import { moderateReviewsAction, replyReviewAction } from "@/lib/actions/admin/reviews";

export type ReviewRow = {
  id: string;
  product: string;
  productHref: string | null;
  author: string;
  email: string;
  rating: number;
  title: string;
  body: string;
  verified: boolean;
  status: "pending" | "approved" | "rejected" | "spam";
  reply: string;
  at: string;
};

const TONE = { pending: "warn", approved: "good", rejected: "neutral", spam: "bad" } as const;

function Reply({ row }: { row: ReviewRow }) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState(row.reply);
  const save = useAdminAction((x: { id: string; body: string }) => replyReviewAction(x));
  if (!open)
    return (
      <button type="button" className="text-xs underline underline-offset-4" onClick={() => setOpen(true)}>
        {row.reply ? "Edit reply" : "Reply"}
      </button>
    );
  return (
    <div className="mt-2 space-y-2">
      <textarea
        className={cn(control, "h-auto py-2")}
        rows={3}
        maxLength={2000}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        aria-label="Reply"
      />
      <div className="flex gap-2">
        <Btn pending={save.pending} onClick={() => save.run({ id: row.id, body }, (r) => r.ok && setOpen(false))}>
          Save reply
        </Btn>
        <Btn variant="outline" onClick={() => setOpen(false)}>
          Cancel
        </Btn>
      </div>
      <Notice result={save.result} />
    </div>
  );
}

export function ReviewTable({ rows }: { rows: ReviewRow[] }) {
  const [sel, setSel] = useState<string[]>([]);
  const act = useAdminAction((x: { ids: string[]; status: ReviewRow["status"] }) => moderateReviewsAction(x));
  const run = (ids: string[], status: ReviewRow["status"]) => act.run({ ids, status }, (r) => r.ok && setSel([]));
  return (
    <div className="space-y-4">
      <Notice result={act.result} />
      {sel.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border border-line bg-ivory p-3 text-sm">
          <span>{sel.length} selected</span>
          <Btn pending={act.pending} onClick={() => run(sel, "approved")}>
            Approve
          </Btn>
          <Btn variant="outline" onClick={() => run(sel, "rejected")}>
            Reject
          </Btn>
          <Btn variant="outline" onClick={() => run(sel, "spam")}>
            Spam
          </Btn>
        </div>
      )}
      <Table head={["", "Review", "Product", "Status", ""]}>
        {rows.map((r) => (
          <tr key={r.id} className="align-top">
            <td className={td}>
              <input
                type="checkbox"
                aria-label={`Select review by ${r.author}`}
                checked={sel.includes(r.id)}
                onChange={(e) => setSel((s) => (e.target.checked ? [...s, r.id] : s.filter((x) => x !== r.id)))}
              />
            </td>
            <td className={`${td} max-w-md`}>
              <p className="flex items-center gap-0.5" aria-label={`${r.rating} stars`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    aria-hidden="true"
                    className={`size-3.5 stroke-champagne ${n <= r.rating ? "fill-champagne" : ""}`}
                  />
                ))}
              </p>
              {r.title && <p className="mt-1 font-medium">{r.title}</p>}
              <p className="mt-1 text-sm whitespace-pre-line">{r.body}</p>
              <p className="mt-2 text-xs text-taupe-strong">
                {r.author} · {r.email} · {r.at}
                {r.verified && <span className="text-success"> · Verified purchase</span>}
              </p>
              {r.reply && <p className="mt-2 border-l border-champagne pl-3 text-xs">Our reply: {r.reply}</p>}
              <Reply row={r} />
            </td>
            <td className={`${td} text-sm`}>
              {r.productHref ? (
                <a href={r.productHref} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                  {r.product}
                </a>
              ) : (
                r.product
              )}
            </td>
            <td className={td}>
              <Badge tone={TONE[r.status]}>{r.status}</Badge>
            </td>
            <td className={`${td} whitespace-nowrap`}>
              {r.status !== "approved" && (
                <Btn pending={act.pending} onClick={() => run([r.id], "approved")}>
                  Approve
                </Btn>
              )}
              {r.status === "approved" && (
                <Btn variant="outline" onClick={() => run([r.id], "rejected")}>
                  Hide
                </Btn>
              )}
            </td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
