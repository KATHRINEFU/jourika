import type { Request } from "express";

const HOST_RE = /^[A-Za-z0-9.-]+(:\d+)?$/;

/**
 * Compute the publicly-reachable origin for this server. In production
 * Replit sets `REPLIT_DOMAINS` (comma-separated) and terminates TLS at
 * the edge, so we can always assume https. In dev we fall back to the
 * incoming Host header, defensively stripped/validated so a malformed
 * header can't smuggle characters into URLs we render or email out.
 */
export function getPublicOrigin(req?: Request): string {
  const domains = process.env["REPLIT_DOMAINS"];
  if (domains) {
    const first = domains.split(",")[0]?.trim();
    if (first) return `https://${first}`;
  }
  const host = (req?.get("host") ?? "").replace(/[\r\n\s]/g, "");
  // Always emit https — Replit terminates TLS at the edge, and emails /
  // share pages need an absolute https URL even in dev. Fall back to
  // https://localhost when the Host header is missing or malformed so
  // callers never have to handle an empty origin.
  if (!HOST_RE.test(host)) return "https://localhost";
  return `https://${host}`;
}
