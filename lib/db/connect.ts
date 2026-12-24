import "server-only";
import mongoose from "mongoose";
import { dbName } from "@/lib/config/app";

/**
 * Cached Mongoose connection (survives dev hot-reloads and serverless warm starts).
 *
 * Security defaults:
 * - sanitizeFilter: any `$`-operator object inside a query filter is neutralised
 *   (wrapped in $eq) → NoSQL-injection protection by default. Server code that
 *   builds its OWN operators (e.g. expiry checks) must mark them with
 *   mongoose's `trusted({ $gt: new Date() })` — never wrap user input in trusted().
 * - strictQuery: unknown fields in filters are dropped.
 * - autoIndex only in development; production indexes are synced by `npm run seed`.
 */
mongoose.set("strictQuery", true);
mongoose.set("sanitizeFilter", true);

type Cache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };
const g = globalThis as unknown as { __mongoose?: Cache };
const cache: Cache = (g.__mongoose ??= { conn: null, promise: null });

export function isDbConfigured() {
  return Boolean(process.env.MONGODB_URI);
}

export async function connectDb(): Promise<typeof mongoose> {
  if (cache.conn) return cache.conn;
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set (add it to .env).");
  cache.promise ??= mongoose.connect(uri, {
    dbName: dbName(),
    autoIndex: process.env.NODE_ENV !== "production",
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 10_000,
  });
  try {
    cache.conn = await cache.promise;
  } catch (err) {
    cache.promise = null;
    throw err;
  }
  return cache.conn;
}
