import { requireStaff } from "@/lib/auth/guards";
import { completeSchema, completeUpload } from "@/lib/media/upload";
import { assertSameOrigin, errorResponse, HttpError } from "@/lib/security/http";

/** Sharp + 7 WebP encodes of a large photo can take a few seconds. */
export const maxDuration = 60;

/** POST /api/upload/complete — staff only. Converts the uploaded file to WebP variants and returns the MediaAsset. */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const actor = await requireStaff("media:upload");
    const parsed = completeSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid request");
    return Response.json(await completeUpload(parsed.data, actor), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
