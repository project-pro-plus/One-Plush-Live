import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { signToken } from "@/lib/media/token";
import { R2_INCOMING_BUCKET, R2_PUBLIC_BUCKET } from "@/lib/config/app";

/**
 * One bucket (lib/config/app.ts):
 * - "incoming/<random>": raw uploads land here via a short-lived presigned PUT and are
 *   deleted once processed (also when processing fails). Names are random and never shown,
 *   so raw originals can't be found in the seconds they exist. Optional extras: an R2
 *   lifecycle rule (prefix "incoming/") and a WAF rule blocking /incoming/ (docs/IMAGE-GUIDE.md).
 * - everything else: processed WebP variants, served at MEDIA_PUBLIC_URL.
 *
 * `local` driver: same flow on the local disk (.media/), for development
 * without an R2 account. Refused in production.
 */
export type MediaStorage = {
  driver: "r2" | "local";
  presignIncomingPut(key: string, contentType: string, contentLength: number, expiresIn: number): Promise<string>;
  getIncoming(key: string): Promise<Buffer>;
  deleteIncoming(key: string): Promise<void>;
  putPublic(key: string, body: Buffer, contentType: string): Promise<void>;
  deletePublic(keys: string[]): Promise<void>;
};

/** Variants never change for a key (content-addressed) → cache forever. */
export const IMMUTABLE_CACHE = "public, max-age=31536000, immutable";

function r2Storage(): MediaStorage {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
  const R2_BUCKET = R2_PUBLIC_BUCKET;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
    throw new Error("R2 is not configured: set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY in .env.");
  }
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
    // Bucket in the path, not the host: the Content-Security-Policy (next.config.ts) allows exactly this host.
    forcePathStyle: true,
    // Browsers can't send the SDK's default CRC32 checksum on presigned PUTs.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });

  return {
    driver: "r2",
    async presignIncomingPut(key, contentType, contentLength, expiresIn) {
      const cmd = new PutObjectCommand({
        Bucket: R2_INCOMING_BUCKET,
        Key: key,
        ContentType: contentType,
        ContentLength: contentLength, // signed → R2 rejects a body of any other size
      });
      return getSignedUrl(client, cmd, {
        expiresIn,
        signableHeaders: new Set(["content-type", "content-length"]),
      });
    },
    async getIncoming(key) {
      const res = await client.send(new GetObjectCommand({ Bucket: R2_INCOMING_BUCKET, Key: key }));
      if (!res.Body) throw new Error("Upload not found");
      return Buffer.from(await res.Body.transformToByteArray());
    },
    async deleteIncoming(key) {
      await client.send(new DeleteObjectCommand({ Bucket: R2_INCOMING_BUCKET, Key: key }));
    },
    async putPublic(key, body, contentType) {
      await client.send(
        new PutObjectCommand({
          Bucket: R2_BUCKET,
          Key: key,
          Body: body,
          ContentType: contentType,
          CacheControl: IMMUTABLE_CACHE,
        }),
      );
    },
    async deletePublic(keys) {
      if (!keys.length) return;
      await client.send(
        new DeleteObjectsCommand({ Bucket: R2_BUCKET, Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true } }),
      );
    },
  };
}

export const LOCAL_MEDIA_ROOT = path.join(process.cwd(), ".media");
const SAFE_KEY = /^[a-z0-9][a-z0-9/_-]*(\.(webp|mp4|webm))?$/;

/** Resolves a key inside a local root, refusing anything that could escape it. */
export function localPath(area: "incoming" | "public", key: string) {
  if (!SAFE_KEY.test(key) || key.includes("..")) throw new Error("Invalid media key");
  return path.join(LOCAL_MEDIA_ROOT, area, ...key.split("/"));
}

function localStorage(): MediaStorage {
  return {
    driver: "local",
    async presignIncomingPut(key, contentType, contentLength, expiresIn) {
      const token = signToken({ k: key, ct: contentType, n: contentLength }, expiresIn);
      return `/api/upload/local?token=${encodeURIComponent(token)}`;
    },
    async getIncoming(key) {
      return readFile(localPath("incoming", key));
    },
    async deleteIncoming(key) {
      await rm(localPath("incoming", key), { force: true });
    },
    async putPublic(key, body) {
      const file = localPath("public", key);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, body);
    },
    async deletePublic(keys) {
      await Promise.all(keys.map((k) => rm(localPath("public", k), { force: true })));
    },
  };
}

/** R2 once its keys are in .env; before that (development only) files are kept in .media/. */
export function mediaDriver(): "r2" | "local" {
  return process.env.R2_ACCESS_KEY_ID ? "r2" : "local";
}

export function getStorage(): MediaStorage {
  const driver = mediaDriver();
  if (driver === "local") {
    if (process.env.NODE_ENV === "production") {
      throw new Error("The local media driver is for development only — configure R2.");
    }
    return localStorage();
  }
  return r2Storage();
}
