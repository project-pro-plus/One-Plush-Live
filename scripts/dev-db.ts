/**
 * Local MongoDB for development — no Atlas account or Docker needed.
 *
 *   npm run db:dev      (leave it running; Ctrl+C to stop)
 *
 * Data is kept in .mongo-dev/ (git-ignored) between runs. Then set
 * MONGODB_URI=mongodb://127.0.0.1:27017 in .env.
 *
 * mongod binary: by default it is downloaded (~100 MB) from fastdl.mongodb.org.
 * That download is unsigned, so Windows Smart App Control blocks it. On such
 * machines install MongoDB Community Server (signed MSI, or
 * `winget install MongoDB.Server`) and set MONGOMS_SYSTEM_BINARY to its mongod.exe,
 * e.g. C:\Program Files\MongoDB\Server\8.2\bin\mongod.exe — or just run that
 * MongoDB service and skip this script.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { MongoMemoryServer } from "mongodb-memory-server";

const dbPath = path.join(process.cwd(), ".mongo-dev");
mkdirSync(dbPath, { recursive: true });

async function main() {
  const server = await MongoMemoryServer.create({
    instance: { port: 27017, ip: "127.0.0.1", dbPath, storageEngine: "wiredTiger" },
  });
  console.log(`✓ MongoDB (dev) running at ${server.getUri()}  — data in .mongo-dev/`);
  console.log("  Put MONGODB_URI=mongodb://127.0.0.1:27017 in .env, then run: npm run seed");

  const stop = async () => {
    await server.stop({ doCleanup: false });
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

main().catch((err) => {
  console.error("✗ Could not start the dev database:", err instanceof Error ? err.message : err);
  process.exit(1);
});
