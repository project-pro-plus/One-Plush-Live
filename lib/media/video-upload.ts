import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import type { StaffActor } from "@/lib/auth/guards";
import { getStorage } from "@/lib/media/storage";
import { signToken, verifyToken } from "@/lib/media/token";
import { MAX_VIDEO_BYTES, VIDEO_TOO_LARGE, VIDEO_TYPES, videoKind } from "@/lib/media/video";
import { HttpError } from "@/lib/security/http";

/** Either step of an upload: ask for an upload link, or finish with its token. */
export const videoUploadSchema = z.union([
  z.strictObject({ token: z.string().min(20).max(2000) }),
  z.strictObject({
    contentType: z.enum(VIDEO_TYPES, "Use an MP4 or WebM video"),
    size: z.number().int().positive().max(MAX_VIDEO_BYTES, VIDEO_TOO_LARGE),
  }),
]);

type VideoClaim = { k: string; video: true; n: number; by: string };

export async function createVideoUpload(input: { contentType: string; size: number }, actor: StaffActor) {
  const key = `incoming/${randomBytes(16).toString("hex")}`;
  const claim: VideoClaim = { k: key, video: true, n: input.size, by: actor.email };
  return {
    uploadUrl: await getStorage().presignIncomingPut(key, input.contentType, input.size, 5 * 60),
    headers: { "Content-Type": input.contentType },
    token: signToken(claim, 30 * 60),
  };
}

/** Checks the uploaded bytes and publishes them. Returns the key saved on the product. */
export async function completeVideoUpload(token: string, actor: StaffActor): Promise<{ key: string }> {
  const claim = verifyToken<VideoClaim>(token);
  if (!claim?.video) throw new HttpError(400, "This upload has expired. Please try again.");
  if (claim.by !== actor.email) throw new HttpError(403, "This upload belongs to another user.");
  const storage = getStorage();
  try {
    const raw = await storage.getIncoming(claim.k).catch(() => {
      throw new HttpError(400, "The file didn’t finish uploading. Please try again.");
    });
    if (raw.length > MAX_VIDEO_BYTES) throw new HttpError(400, VIDEO_TOO_LARGE);
    if (raw.length !== claim.n) throw new HttpError(400, "Upload size mismatch.");
    const kind = videoKind(raw);
    if (!kind) throw new HttpError(422, "This isn’t an MP4 or WebM video.");
    const key = `videos/${createHash("sha256").update(raw).digest("hex").slice(0, 24)}.${kind}`;
    await storage.putPublic(key, raw, `video/${kind}`);
    return { key };
  } finally {
    await storage.deleteIncoming(claim.k).catch(() => {});
  }
}
