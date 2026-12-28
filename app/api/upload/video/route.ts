import { requireStaff } from "@/lib/auth/guards";
import { completeVideoUpload, createVideoUpload, videoUploadSchema } from "@/lib/media/video-upload";
import { assertSameOrigin, errorResponse, HttpError } from "@/lib/security/http";

export const maxDuration = 60;

/** POST /api/upload/video — staff only. { contentType, size } → upload link; { token } → publishes the uploaded video. */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const actor = await requireStaff("media:upload");
    const parsed = videoUploadSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new HttpError(400, "Use an MP4 or WebM video of up to 3 MB.");
    const d = parsed.data;
    const out = "token" in d ? await completeVideoUpload(d.token, actor) : await createVideoUpload(d, actor);
    return Response.json(out, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
