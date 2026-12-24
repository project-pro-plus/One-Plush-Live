import { readFile } from "node:fs/promises";
import { IMMUTABLE_CACHE, localPath, mediaDriver } from "@/lib/media/storage";

/**
 * DEVELOPMENT ONLY — serves processed WebP variants from .media/public when
 * no R2 keys (development), mimicking media.oneplush.lk. 404 in production.
 */
export async function GET(_req: Request, ctx: RouteContext<"/dev-media/[...path]">) {
  if (process.env.NODE_ENV === "production" || mediaDriver() !== "local") {
    return new Response("Not found", { status: 404 });
  }
  const { path } = await ctx.params;
  const key = path.join("/");
  if (!/^[a-z0-9-]+\/[a-f0-9]{24}\/w\d{2,4}\.webp$/.test(key)) return new Response("Not found", { status: 404 });
  try {
    const body = await readFile(localPath("public", key));
    return new Response(new Uint8Array(body), {
      headers: { "Content-Type": "image/webp", "Cache-Control": IMMUTABLE_CACHE, "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
