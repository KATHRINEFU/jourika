import type { Request } from "express";

const HOST_RE = /^[A-Za-z0-9.-]+(:\d+)?$/;

/**
 * Compute the publicly-reachable origin for this server (used in share pages
 * and emails).
 *
 * 1. `PUBLIC_URL` — set this in production, e.g. `https://jourika.com`.
 * 2. `RAILWAY_PUBLIC_DOMAIN` — set automatically by Railway.
 * 3. The incoming Host header, defensively validated so a malformed header
 *    can't smuggle characters into URLs we render or email out.
 *
 * Hosts terminate TLS at the edge, so we always emit https.
 */
export function getPublicOrigin(req?: Request): string {
  const configured = process.env["PUBLIC_URL"]?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  const domain = process.env["RAILWAY_PUBLIC_DOMAIN"]?.trim();
  if (domain) return `https://${domain}`;

  const host = (req?.get("host") ?? "").replace(/[\r\n\s]/g, "");
  if (!HOST_RE.test(host)) return "https://localhost";
  return `https://${host}`;
}
