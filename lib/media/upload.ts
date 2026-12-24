import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { ImageRejectedError, processImage } from "@/lib/media/process";
import { ACCEPTED_TYPES, isSlotId, MAX_UPLOAD_BYTES, UPLOAD_SLOTS, type SlotId } from "@/lib/media/slots";
import { getStorage } from "@/lib/media/storage";
import { signToken, verifyToken } from "@/lib/media/token";
import type { MediaAsset } from "@/lib/media/url";
import { HttpError } from "@/lib/security/http";
import type { StaffActor } from "@/lib/auth/guards";
import { Media } from "@/models/Media";

const PRESIGN_TTL = 5 * 60; // seconds to start the PUT
const COMPLETE_TTL = 30 * 60; // seconds to call /complete after presign

export const presignSchema = z.strictObject({
  slot: z.string().refine(isSlotId, "Unknown upload slot"),
  contentType: z.enum(ACCEPTED_TYPES),
  size: z.number().int().positive().max(MAX_UPLOAD_BYTES, "File is larger than 20 MB"),
  filename: z.string().trim().max(200).optional(),
});

export const completeSchema = z.strictObject({
  token: z.string().min(20).max(2000),
  alt: z.string().trim().max(200).optional(),
});

type UploadClaim = { k: string; s: SlotId; n: number; ct: string; fn?: string; by: string };

/** Step 1 — returns a short-lived URL the browser PUTs the raw file to (private incoming bucket). */
export async function createUpload(input: z.infer<typeof presignSchema>, actor: StaffActor) {
  const storage = getStorage();
  const key = `incoming/${randomBytes(16).toString("hex")}`;
  const url = await storage.presignIncomingPut(key, input.contentType, input.size, PRESIGN_TTL);
  const claim: UploadClaim = {
    k: key,
    s: input.slot as SlotId,
    n: input.size,
    ct: input.contentType,
    fn: input.filename?.slice(0, 200),
    by: actor.email,
  };
  return {
    uploadUrl: url,
    headers: { "Content-Type": input.contentType },
    token: signToken(claim, COMPLETE_TTL),
    driver: storage.driver,
  };
}

/** Step 2 — validate the uploaded bytes, convert to WebP variants, publish to the media bucket, index in MongoDB. */
export async function completeUpload(input: z.infer<typeof completeSchema>, actor: StaffActor): Promise<MediaAsset> {
  const claim = verifyToken<UploadClaim>(input.token);
  if (!claim || !isSlotId(claim.s)) throw new HttpError(400, "This upload has expired. Please try again.");
  if (claim.by !== actor.email) throw new HttpError(403, "This upload belongs to another user.");

  const slot = UPLOAD_SLOTS[claim.s];
  const storage = getStorage();

  let raw: Buffer;
  try {
    raw = await storage.getIncoming(claim.k);
  } catch {
    throw new HttpError(400, "The file didn’t finish uploading. Please try again.");
  }

  try {
    if (raw.length !== claim.n || raw.length > MAX_UPLOAD_BYTES) throw new HttpError(400, "Upload size mismatch.");

    let img;
    try {
      img = await processImage(raw, slot);
    } catch (e) {
      if (e instanceof ImageRejectedError) throw new HttpError(422, e.message);
      throw e;
    }

    const key = `${slot.folder}/${img.hash}`;
    const alt = input.alt ?? "";
    const asset: MediaAsset = {
      key,
      slot: slot.id,
      width: img.width,
      height: img.height,
      widths: img.variants.map((v) => v.width),
      blurDataURL: img.blurDataURL,
      alt,
    };

    const db = isDbConfigured();
    if (db) {
      await connectDb();
      const existing = await Media.findOne({ key, status: "ready" }).lean();
      if (existing) return { ...asset, id: String(existing._id), alt: alt || existing.alt || "" };
    } else if (process.env.NODE_ENV === "production") {
      throw new Error("MONGODB_URI is required in production.");
    }

    // Publish variants (content-addressed keys → safe to overwrite, cached immutably).
    await Promise.all(img.variants.map((v) => storage.putPublic(`${key}/w${v.width}.webp`, v.body, "image/webp")));

    if (!db) return asset; // dev without a database: nothing to index yet

    const doc = await Media.create({
      key,
      slot: slot.id,
      width: img.width,
      height: img.height,
      widths: asset.widths,
      bytes: img.variants.reduce((n, v) => n + v.body.length, 0),
      blurDataURL: img.blurDataURL,
      alt,
      original: {
        name: claim.fn,
        format: img.sourceFormat,
        bytes: raw.length,
        width: img.sourceWidth,
        height: img.sourceHeight,
      },
      uploadedBy: actor.id ?? undefined,
      uploadedByEmail: actor.email,
    });
    return { ...asset, id: String(doc._id) };
  } finally {
    // The raw original is never kept.
    await storage.deleteIncoming(claim.k).catch(() => {});
  }
}
