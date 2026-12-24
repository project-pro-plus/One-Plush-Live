import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import type { ReactElement } from "react";

/* Captured emails instead of sending; after() runs immediately outside a request. */
const outbox: { to: string; subject: string; url?: string; code?: string }[] = [];
const mail = { down: false };
vi.mock("next/server", () => ({ after: (fn: () => unknown) => fn() }));
vi.mock("@/lib/email/send", () => {
  type Sent = { to: string; subject: string; react: ReactElement<{ url?: string; code?: string }> };
  const capture = async ({ to, subject, react }: Sent) => {
    if (mail.down) throw new Error("mail server down");
    outbox.push({ to, subject, url: react.props.url, code: react.props.code });
  };
  return { formatWhen: () => "now", sendEmail: capture, sendEmailSafe: capture };
});
vi.mock("@/lib/auth/session", () => ({
  revokeAllSessions: vi.fn(async () => {}),
  deviceId: async () => "test-device",
  createSession: async (user: string, kind: "admin") => {
    const { Session } = await import("@/models/Session");
    const soon = new Date(Date.now() + 600_000);
    const s = await Session.create({
      user,
      kind,
      tokenHash: crypto.randomUUID(),
      idleExpiresAt: soon,
      expiresAt: soon,
    });
    return String(s._id);
  },
}));

const svc = await import("@/lib/auth/service");
const { User } = await import("@/models/User");
const { SecurityEvent } = await import("@/models/System");
const { Session } = await import("@/models/Session");

const req = { ip: "203.0.113.7", userAgent: "vitest", device: "Test on CI" };
const tokenOf = (url?: string) => new URL(url!).searchParams.get("token")!;
/**
 * Database for these tests, in order:
 * 1. MONGODB_TEST_URI, else MONGODB_URI (`npm run test:db` loads it from .env) — a real
 *    cluster; a throwaway database `oneplush_test_<random>` is created and DROPPED
 *    afterwards (your real database is never touched).
 * 2. An in-memory mongod (mongodb-memory-server). On Windows with Smart App Control
 *    the downloaded binary is blocked — set MONGOMS_SYSTEM_BINARY to a signed mongod.exe.
 * If neither works, the tests are reported as skipped.
 */
let server: MongoMemoryServer | null = null;
let testUri: string | null = process.env.MONGODB_TEST_URI || process.env.MONGODB_URI || null;
const testDb = `oneplush_test_${Math.random().toString(36).slice(2, 8)}`;
if (!testUri) {
  try {
    server = await MongoMemoryServer.create();
    testUri = server.getUri();
  } catch (err) {
    console.warn(`⚠ auth-flow tests SKIPPED — no MongoDB available (${err instanceof Error ? err.message : err}).`);
  }
}
const suite = testUri ? describe : describe.skip;
let ipCounter = 0;
const freshReq = () => ({ ...req, ip: `198.51.100.${++ipCounter}` }); // separate rate-limit buckets per test

beforeAll(async () => {
  if (!testUri) return;
  process.env.HIBP_DISABLED = "true";
  process.env.MONGODB_URI = testUri;
  process.env.MONGODB_DB = testDb;
  const { connectDb } = await import("@/lib/db/connect");
  await connectDb();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
}, 120_000);
afterAll(async () => {
  if (!testUri) return;
  if (mongoose.connection.db?.databaseName === testDb) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await server?.stop();
}, 60_000);
beforeEach(() => {
  outbox.length = 0;
});

const newUser = (email: string) => ({
  firstName: "Nadeesha",
  lastName: "Perera",
  email,
  phone: "0771234567",
  password: "Lotus#Garden2026",
  newsletter: true,
});

suite("registration → verification → sign-in", () => {
  it("creates an unverified user, hashes the password and stores only a token hash", async () => {
    const r = await svc.registerUser(newUser("a@example.lk"), freshReq());
    expect(r.ok).toBe(true);
    const u = await User.findOne({ email: "a@example.lk" }).select("+passwordHash +verifyTokenHash").lean();
    expect(u?.emailVerified).toBe(false);
    expect(u?.passwordHash).toMatch(/^\$argon2id\$/);
    const token = tokenOf(outbox[0].url);
    expect(u?.verifyTokenHash).not.toContain(token);
    expect(u?.verifyTokenHash).toHaveLength(64);
  });

  it("refuses sign-in until verified, then verifies once (single use)", async () => {
    await svc.registerUser(newUser("b@example.lk"), freshReq());
    const token = tokenOf(outbox[0].url);
    const before = await svc.passwordSignIn("b@example.lk", "Lotus#Garden2026", freshReq());
    expect(before.ok === false && before.code).toBe("unverified");

    expect((await svc.verifyEmailToken(token, req)).ok).toBe(true);
    expect((await svc.verifyEmailToken(token, req)).ok).toBe(false); // reused
    expect(outbox.some((m) => m.subject.startsWith("Welcome"))).toBe(true);

    const after = await svc.passwordSignIn("b@example.lk", "Lotus#Garden2026", freshReq());
    expect(after.ok).toBe(true);
  });

  it("gives the same answer for an existing email (no enumeration) and emails the owner instead", async () => {
    await svc.registerUser(newUser("c@example.lk"), freshReq());
    await svc.verifyEmailToken(tokenOf(outbox[0].url), req);
    outbox.length = 0;
    const again = await svc.registerUser({ ...newUser("c@example.lk"), password: "Other#Garden2026" }, freshReq());
    const fresh = await svc.registerUser(newUser("brand-new@example.lk"), freshReq());
    expect(again).toEqual(fresh);
    expect(outbox.find((m) => m.to === "c@example.lk")?.subject).toMatch(/already have/);
    expect(await User.countDocuments({ email: "c@example.lk" })).toBe(1);
  });

  it("returns the same error for unknown email and wrong password", async () => {
    const a = await svc.passwordSignIn("nobody@example.lk", "Whatever#1234", freshReq());
    const b = await svc.passwordSignIn("c@example.lk", "Wrong#Password1", freshReq());
    expect(a.ok === false && a.error).toBe(b.ok === false && b.error);
  });

  it("rejects an expired verification link", async () => {
    await svc.registerUser(newUser("d@example.lk"), freshReq());
    await User.updateOne({ email: "d@example.lk" }, { verifyTokenExp: new Date(Date.now() - 1000) });
    expect((await svc.verifyEmailToken(tokenOf(outbox[0].url), req)).ok).toBe(false);
  });
});

suite("lockout", () => {
  it("locks for 15 minutes after 5 wrong passwords, even for the right password, and emails the user", async () => {
    await svc.registerUser(newUser("lock@example.lk"), freshReq());
    await svc.verifyEmailToken(tokenOf(outbox[0].url), req);
    for (let i = 0; i < 5; i++) await svc.passwordSignIn("lock@example.lk", `Wrong#Pass${i}aa`, freshReq());
    const r = await svc.passwordSignIn("lock@example.lk", "Lotus#Garden2026", freshReq());
    expect(r.ok === false && r.code).toBe("locked");
    expect(outbox.some((m) => m.subject.includes("locked"))).toBe(true);
    expect(await SecurityEvent.countDocuments({ type: "account_locked" })).toBeGreaterThan(0);
  }, 30_000);
});

suite("rate limiting", () => {
  it("blocks the 11th sign-in attempt from one IP within 15 minutes", async () => {
    const one = { ...req, ip: "192.0.2.99" };
    let last;
    for (let i = 0; i < 11; i++) last = await svc.passwordSignIn(`nobody${i}@example.lk`, "Whatever#1234", one);
    expect(last?.ok === false && last.code).toBe("rate");
  }, 30_000);
});

suite("password reset", () => {
  it("resets with a single-use token, unlocks and revokes sessions", async () => {
    const r1 = await svc.requestPasswordReset("lock@example.lk", undefined, freshReq());
    const r2 = await svc.requestPasswordReset("ghost@example.lk", undefined, freshReq());
    expect(r1).toEqual(r2); // no enumeration
    const token = tokenOf(outbox.find((m) => m.to === "lock@example.lk")!.url);
    expect((await svc.resetPasswordWithToken(token, "New#Garden2027x", freshReq())).ok).toBe(true);
    expect((await svc.resetPasswordWithToken(token, "New#Garden2028x", freshReq())).ok).toBe(false);
    const { revokeAllSessions } = await import("@/lib/auth/session");
    expect(revokeAllSessions).toHaveBeenCalled();
    expect((await svc.passwordSignIn("lock@example.lk", "New#Garden2027x", freshReq())).ok).toBe(true);
  }, 30_000);
});

suite("admin two-step sign-in", () => {
  it("blocks customers from admin sign-in with the generic error", async () => {
    const r = await svc.staffSignIn("b@example.lk", "Lotus#Garden2026", freshReq());
    expect(r.ok === false && r.error).toMatch(/don’t match/);
  });

  const makeAdmin = async (email: string) => {
    const { hashPassword } = await import("@/lib/auth/password");
    const u = await User.create({
      role: "super_admin",
      firstName: "Store",
      lastName: "Owner",
      email,
      passwordHash: await hashPassword("Owner#Garden2026"),
      emailVerified: true,
      mustChangePassword: true,
    });
    return { id: String(u._id), email, firstName: "Store" };
  };
  const send = async (admin: Awaited<ReturnType<typeof makeAdmin>>) => {
    const r = await svc.sendSignInCode(admin, req, { kind: "admin" });
    if (!r.ok) throw new Error(r.error);
    return { sessionId: r.sessionId, code: outbox.at(-1)!.code! };
  };
  const other = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, "0");

  it("emails a code that works once, only for the sign-in it was sent for", async () => {
    const admin = await makeAdmin("owner@example.lk");
    expect((await svc.staffSignIn(admin.email, "Owner#Garden2026", freshReq())).ok).toBe(true);
    const first = await send(admin);
    expect(outbox.at(-1)).toMatchObject({ to: admin.email, subject: "Your ONE PLUSH sign-in code" });
    expect(first.code).toMatch(/^\d{6}$/);
    const stored = await Session.findById(first.sessionId).select("+codeHash").lean();
    expect(stored?.codeHash).toBeTruthy();
    expect(stored?.codeHash).not.toContain(first.code);

    const second = await send(admin); // another browser
    expect((await svc.verifySignInCode(admin, first.sessionId, "admin", other(first.code), req)).ok).toBe(false);
    if (first.code !== second.code)
      expect((await svc.verifySignInCode(admin, second.sessionId, "admin", first.code, req)).ok).toBe(false);
    const both = await Promise.all(
      [1, 2].map(() => svc.verifySignInCode(admin, first.sessionId, "admin", first.code, req)),
    );
    expect(both.filter((r) => r.ok)).toHaveLength(1); // used twice at the same moment
  });

  it("never lets a customer's code open the admin, or the other way round", async () => {
    const admin = await makeAdmin("owner5@example.lk");
    const a = await send(admin);
    expect((await svc.verifySignInCode(admin, a.sessionId, "customer", a.code, req)).ok).toBe(false);
    const c = await svc.sendSignInCode(admin, req, { kind: "customer", remember: true });
    if (!c.ok) throw new Error(c.error);
    const code = outbox.at(-1)!.code!;
    expect((await svc.verifySignInCode(admin, c.sessionId, "admin", code, req)).ok).toBe(false);
    expect((await svc.verifySignInCode(admin, c.sessionId, "customer", code, req)).ok).toBe(true);
  });

  it("stops after 5 wrong guesses, and when the code is too old", async () => {
    const admin = await makeAdmin("owner2@example.lk");
    const a = await send(admin);
    for (let i = 0; i < 5; i++) await svc.verifySignInCode(admin, a.sessionId, "admin", other(a.code), req);
    expect(await svc.verifySignInCode(admin, a.sessionId, "admin", a.code, req)).toMatchObject({
      ok: false,
      code: "expired",
    });

    const b = await send(admin);
    await Session.updateOne({ _id: b.sessionId }, { codeExp: new Date(Date.now() - 1000) });
    expect(await svc.verifySignInCode(admin, b.sessionId, "admin", b.code, req)).toMatchObject({
      ok: false,
      code: "expired",
    });
  });

  it("refuses another person's sign-in, limits emails, and says so when the email can't be sent", async () => {
    const [admin, intruder] = [await makeAdmin("owner3@example.lk"), await makeAdmin("owner4@example.lk")];
    const a = await send(admin);
    expect((await svc.verifySignInCode(intruder, a.sessionId, "admin", a.code, req)).ok).toBe(false);
    mail.down = true;
    const failed = await svc.sendSignInCode(admin, req, { kind: "admin" });
    mail.down = false;
    expect(failed.ok === false && failed.error).toMatch(/couldn’t email/);
    for (let i = 0; i < 6; i++) await send(admin);
    expect(await svc.sendSignInCode(admin, req, { kind: "admin" })).toMatchObject({ ok: false, code: "rate" });
  });
});

suite("NoSQL injection guard", () => {
  it("neutralises operator objects that reach a query (sanitizeFilter), while trusted server operators still work", async () => {
    const attack = { $ne: null } as unknown as string; // e.g. a JSON body smuggling an operator
    // The operator is wrapped in $eq, so it can only ever match a literal value — here it is rejected outright.
    await expect(User.findOne({ email: attack })).rejects.toThrow(/Cast to string/);
    await expect(User.countDocuments({ passwordHash: { $exists: true } as unknown as string })).rejects.toThrow(
      /Cast to string/,
    );
    const { trusted } = await import("mongoose");
    expect(await User.countDocuments({ createdAt: trusted({ $lt: new Date(Date.now() + 60_000) }) })).toBeGreaterThan(
      0,
    );
  });
});
