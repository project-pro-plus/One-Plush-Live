import "server-only";

/** An error with an HTTP status, safe to show to the client (no internals). */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * CSRF defence for JSON API routes: the browser always sends `Origin` on
 * cross-site POST/PUT, so we require it to match the site's own origin.
 * (Server Actions get the same check from Next.js automatically.)
 */
export function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) throw new HttpError(403, "Missing origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new HttpError(403, "Bad origin");
  }
  if (!host || originHost !== host) throw new HttpError(403, "Cross-site request blocked");
}

/** Turns thrown errors into JSON responses without leaking stack traces. */
export function errorResponse(err: unknown) {
  if (err instanceof HttpError) return Response.json({ error: err.message }, { status: err.status });
  console.error(err);
  return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}
