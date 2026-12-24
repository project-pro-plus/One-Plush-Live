import mongoose from "mongoose";

/**
 * A throwaway database (`oneplush_test_<random>`) on MONGODB_TEST_URI or MONGODB_URI, dropped
 * afterwards. Orders use transactions, which need a replica set, so these tests are skipped
 * (and say so) when no real MongoDB is configured. Run with `npm run test:db`.
 */
export const testUri = process.env.MONGODB_TEST_URI || process.env.MONGODB_URI || null;
const name = `oneplush_test_${Math.random().toString(36).slice(2, 8)}`;

export async function openTestDb(models: { syncIndexes(): Promise<unknown>; createCollection(): Promise<unknown> }[]) {
  process.env.MONGODB_URI = testUri!;
  process.env.MONGODB_DB = name;
  const { connectDb } = await import("@/lib/db/connect");
  await connectDb();
  await Promise.all(
    models.map(async (m) => {
      await m.createCollection();
      await m.syncIndexes();
    }),
  );
}

export async function dropTestDb() {
  if (mongoose.connection.db?.databaseName === name) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
