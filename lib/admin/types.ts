/** Answer of every admin action (client-safe). */
export type AdminResult<T = undefined> =
  { ok: true; message?: string; data?: T } | { ok: false; error: string; fields?: Record<string, string> };
