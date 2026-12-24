import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { localPath, mediaDriver } from "@/lib/media/storage";
import { verifyToken } from "@/lib/media/token";

/**
 * DEVELOPMENT ONLY — stands in for R2's presigned PUT when there are no R2 keys (development).
 * The token is the same kind of signed, expiring claim (key, type, exact size).
 */
export async function PUT(req: Request) {
  if (process.env.NODE_ENV === "production" || mediaDriver() !== "local") {
    return new Response("Not found", { status: 404 });
  }
  const token = new URL(req.url).searchParams.get("token") ?? "";
  const claim = verifyToken<{ k: string; ct: string; n: number }>(token);
  if (!claim) return new Response("Upload link expired", { status: 403 });
  if (req.headers.get("content-type") !== claim.ct) return new Response("Wrong content type", { status: 400 });

  const body = Buffer.from(await req.arrayBuffer());
  if (body.length !== claim.n) return new Response("Size mismatch", { status: 400 });

  const file = localPath("incoming", claim.k);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, body);
  return new Response(null, { status: 200 });
}
