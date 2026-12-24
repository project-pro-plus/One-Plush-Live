import "server-only";
import { notFound } from "next/navigation";
import { Types } from "mongoose";
import { requireAdminPage } from "@/lib/auth/guards";
import type { Permission } from "@/lib/auth/rbac";
import { connectDb } from "@/lib/db/connect";
import { toAsset, type ImageRef } from "@/lib/media/ref";

/** Opens an admin page: checks the staff member, connects, and reads the id from the address. */
export async function openPage(permission: Permission) {
  const session = await requireAdminPage(permission);
  await connectDb();
  return session;
}

/** "new" → null; a real id → the id; anything else → 404. */
export function idParam(id: string): string | null {
  if (id === "new") return null;
  if (!Types.ObjectId.isValid(id) || !/^[a-f0-9]{24}$/.test(id)) notFound();
  return id;
}

export const img = (r: unknown) => toAsset(r as ImageRef | undefined);
export const seoValue = (
  s: { title?: string | null; description?: string | null; noindex?: boolean | null } | null | undefined,
) => ({
  title: s?.title ?? "",
  description: s?.description ?? "",
  noindex: !!s?.noindex,
});
