import { randomUUID } from "node:crypto";
import type { Request, Response, NextFunction } from "express";

declare module "express-serve-static-core" {
  interface Request {
    sessionId: string;
  }
}

const COOKIE_NAME = "jourika_sid";
const HEADER_NAME = "x-session-id";
// 1 year — sessions are anonymous identifiers, not auth tokens, so a long
// lifetime is safe and lets users keep their history across visits.
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;
const SID_RE = /^[A-Za-z0-9_-]{16,128}$/;

function pickIncomingSessionId(req: Request): string | null {
  const headerVal = req.header(HEADER_NAME);
  if (headerVal && SID_RE.test(headerVal)) return headerVal;

  // cookie-parser populates req.cookies (or req.signedCookies). We use
  // unsigned cookies — the value is opaque + random, and it gates only
  // private *visibility* of the user's own anonymous history (no
  // privileged actions), so a signature would add complexity without
  // adding meaningful security.
  const cookieVal = (req as Request & { cookies?: Record<string, string> }).cookies?.[COOKIE_NAME];
  if (cookieVal && SID_RE.test(cookieVal)) return cookieVal;

  return null;
}

/**
 * Anonymous-session middleware.
 *
 * Resolves a stable per-client session id from (in order):
 *   1. `X-Session-Id` request header (used by the mobile app, which
 *      persists the id in AsyncStorage and sends it explicitly).
 *   2. `jourika_sid` cookie (used by the web app — set automatically by
 *      this middleware, sent automatically by the browser).
 *   3. Newly generated UUID, written back as a Set-Cookie so the next
 *      request from the same browser carries it.
 *
 * The id is exposed as `req.sessionId` for routes to scope queries.
 */
export function sessionMiddleware(req: Request, res: Response, next: NextFunction): void {
  const existing = pickIncomingSessionId(req);
  const sessionId = existing ?? randomUUID();
  req.sessionId = sessionId;

  if (!existing) {
    // Always issue the cookie when we mint a new id so the *web* client
    // gets a stable session even if it never sends the header. Mobile
    // ignores cookies but doesn't rely on this branch (it manages its
    // own id in AsyncStorage and sends it via X-Session-Id).
    const isProd = process.env["NODE_ENV"] === "production";
    res.cookie(COOKIE_NAME, sessionId, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      maxAge: ONE_YEAR_SECONDS * 1000,
      path: "/",
    });
  }

  next();
}
