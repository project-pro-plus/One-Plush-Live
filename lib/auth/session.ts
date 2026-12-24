import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";
import { trusted, type Types } from "mongoose";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { randomToken, sha256 } from "@/lib/auth/crypto";
import type { RequestInfo } from "@/lib/security/request";
import { Session } from "@/models/Session";
import { User } from "@/models/User";

/**
 * Server-side sessions. The cookie holds a random 256-bit token; MongoDB holds
 * only its SHA-256, so sessions can be listed and revoked ("log out everywhere").
 *
 * Customers and staff use SEPARATE cookies and session kinds, so a customer
 * session can never be used on /admin and vice versa.
 */
export type SessionKind = "customer" | "admin";

const PROD = process.env.NODE_ENV === "production";
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

// __Host- prefix: Secure, Path=/, no Domain — the cookie can't be set or read by subdomains.
export const COOKIE = {
  customer: PROD ? "__Host-op_session" : "op_session",
  admin: PROD ? "__Host-op_admin" : "op_admin",
  device: PROD ? "__Host-op_device" : "op_device",
} as const;

export const TIMEOUTS = {
  customer: { idle: 12 * HOUR, absolute: DAY },
  customerRemember: { idle: 14 * DAY, absolute: 30 * DAY },
  pending: { idle: 10 * MIN, absolute: 10 * MIN }, // between password and emailed code
  admin: { idle: 60 * MIN, absolute: 8 * HOUR },
} as const;

const TOUCH_EVERY = 5 * MIN;

function timeoutsFor(kind: SessionKind, opts: { remember?: boolean; twoFactorPassed?: boolean }) {
  if (!opts.twoFactorPassed) return TIMEOUTS.pending;
  if (kind === "admin") return TIMEOUTS.admin;
  return opts.remember ? TIMEOUTS.customerRemember : TIMEOUTS.customer;
}

async function setCookie(kind: SessionKind, token: string, expires: Date | undefined) {
  (await cookies()).set(COOKIE[kind], token, {
    httpOnly: true,
    secure: PROD,
    sameSite: "lax",
    path: "/",
    expires, // undefined → browser-session cookie ("remember me" off)
    priority: "high",
  });
}

/**
 * Creates a fresh session and sets its cookie. Any existing session of the same
 * kind in this browser is revoked first — the token is ROTATED on every sign-in
 * and privilege change, defeating session fixation.
 */
export async function createSession(
  userId: Types.ObjectId | string,
  kind: SessionKind,
  req: RequestInfo,
  opts: { remember?: boolean; twoFactorPassed?: boolean } = {},
): Promise<string> {
  await connectDb();
  await revokeCurrentSession(kind, { clearCookie: false });
  const t = timeoutsFor(kind, opts);
  const now = Date.now();
  const token = randomToken();
  const session = await Session.create({
    user: userId,
    tokenHash: sha256(token),
    kind,
    twoFactorPassed: !!opts.twoFactorPassed,
    remember: !!opts.remember,
    userAgent: req.userAgent,
    ip: req.ip,
    device: req.device,
    lastSeenAt: new Date(now),
    idleExpiresAt: new Date(now + t.idle),
    expiresAt: new Date(now + t.absolute),
  });
  const persistent = kind === "admin" || !opts.twoFactorPassed || !!opts.remember;
  await setCookie(kind, token, persistent ? new Date(now + t.absolute) : undefined);
  return String(session._id);
}

export type SessionUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  emailVerified: boolean;
  mustChangePassword: boolean;
};

export type ActiveSession = {
  id: string;
  kind: SessionKind;
  twoFactorPassed: boolean;
  remember: boolean;
  user: SessionUser;
};

/**
 * Reads and validates the session for this request.
 * Checks: token hash exists, not revoked, not past idle or absolute expiry,
 * user still active. Slides the idle timeout at most every 5 minutes.
 *
 * Deduplicated per render, keyed by the cookie's token: after an action rotates the
 * session (new cookie) or changes the user, the next read in the same request is fresh
 * instead of reusing the result from before the change.
 */
export async function readSession(kind: SessionKind): Promise<ActiveSession | null> {
  const s = await readAnySession(kind);
  return s?.twoFactorPassed ? s : null;
}

/** The half-finished sign-in of this browser: password accepted, emailed code not entered yet. */
export async function readPendingSession(kind: SessionKind): Promise<ActiveSession | null> {
  const s = await readAnySession(kind);
  return s && !s.twoFactorPassed ? s : null;
}

async function readAnySession(kind: SessionKind): Promise<ActiveSession | null> {
  const token = (await cookies()).get(COOKIE[kind])?.value;
  if (!token || token.length > 100 || !isDbConfigured()) return null;
  return readSessionByToken(kind, token);
}

const readSessionByToken = cache(async (kind: SessionKind, token: string): Promise<ActiveSession | null> => {
  // A session is per-request data: never part of a prefetch or prerender (also makes
  // the expiry checks below safe to read the clock).
  await connection();
  await connectDb();
  const session = await Session.findOne({ tokenHash: sha256(token), kind, revokedAt: null });
  const now = Date.now();
  if (!session || session.expiresAt.getTime() <= now || session.idleExpiresAt.getTime() <= now) return null;

  const user = await User.findById(session.user)
    .select("email firstName lastName role emailVerified mustChangePassword status")
    .lean();
  if (!user || user.status !== "active") return null;

  if (now - session.lastSeenAt.getTime() > TOUCH_EVERY) {
    const t = timeoutsFor(kind, { remember: session.remember, twoFactorPassed: session.twoFactorPassed });
    await Session.updateOne(
      { _id: session._id },
      { lastSeenAt: new Date(now), idleExpiresAt: new Date(Math.min(now + t.idle, session.expiresAt.getTime())) },
    );
  }

  return {
    id: String(session._id),
    kind,
    twoFactorPassed: session.twoFactorPassed,
    remember: session.remember,
    user: {
      id: String(user._id),
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      emailVerified: user.emailVerified,
      mustChangePassword: !!user.mustChangePassword,
    },
  };
});

/** Turns a pending session into a full one after a correct emailed code — with a NEW token (privilege change). */
export async function completeTwoFactor(pending: ActiveSession, req: RequestInfo) {
  await createSession(pending.user.id, pending.kind, req, { remember: pending.remember, twoFactorPassed: true });
}

export async function revokeCurrentSession(kind: SessionKind, opts: { clearCookie?: boolean } = {}) {
  const jar = await cookies();
  const token = jar.get(COOKIE[kind])?.value;
  if (token && token.length <= 100 && isDbConfigured()) {
    await connectDb();
    await Session.updateOne({ tokenHash: sha256(token), revokedAt: null }, { revokedAt: new Date() });
  }
  if (opts.clearCookie !== false) jar.delete(COOKIE[kind]);
}

/** "Log out everywhere" / password change: revokes every session of the user, optionally keeping one. */
export async function revokeAllSessions(userId: Types.ObjectId | string, exceptSessionId?: string) {
  await connectDb();
  await Session.updateMany(
    { user: userId, revokedAt: null, ...(exceptSessionId ? { _id: trusted({ $ne: exceptSessionId }) } : {}) },
    { revokedAt: new Date() },
  );
}

export async function listSessions(userId: string, kind: SessionKind) {
  await connectDb();
  return Session.find({
    user: userId,
    kind,
    revokedAt: null,
    expiresAt: trusted({ $gt: new Date() }),
    idleExpiresAt: trusted({ $gt: new Date() }),
  })
    .sort({ lastSeenAt: -1 })
    .select("device ip lastSeenAt createdAt")
    .lean();
}

/** Revokes one session — only if it belongs to this user (no IDOR). */
export async function revokeOwnSession(userId: string, sessionId: string) {
  await connectDb();
  await Session.updateOne({ _id: sessionId, user: userId, revokedAt: null }, { revokedAt: new Date() });
}

/** Long-lived random device id, used only to spot sign-ins from a new device. */
export async function deviceId(): Promise<string> {
  const jar = await cookies();
  let id = jar.get(COOKIE.device)?.value;
  if (!id || id.length > 64) {
    id = randomToken(16);
    jar.set(COOKIE.device, id, { httpOnly: true, secure: PROD, sameSite: "lax", path: "/", maxAge: 400 * 24 * 3600 });
  }
  return id;
}
