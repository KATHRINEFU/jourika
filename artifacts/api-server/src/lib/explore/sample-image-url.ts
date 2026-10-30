import { createHash } from "node:crypto";

// Replacing an approved sample must not reuse a browser's cached old image.
export function sampleImageUrl(id: string, objectPath?: string | null): string {
  const url = `/api/explore/styles/${encodeURIComponent(id)}/image`;
  return objectPath
    ? `${url}?v=${createHash("sha256").update(objectPath).digest("hex").slice(0, 12)}`
    : url;
}
