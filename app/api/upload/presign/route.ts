import { requireStaff } from "@/lib/auth/guards";
import { createUpload, presignSchema } from "@/lib/media/upload";
import { assertSameOrigin, errorResponse, HttpError } from "@/lib/security/http";

/** POST /api/upload/presign — staff only. Returns a 5-minute presigned PUT URL for one image. */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const actor = await requireStaff("media:upload");
    const parsed = presignSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid request");
    return Response.json(await createUpload(parsed.data, actor), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
