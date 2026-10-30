import { z } from "zod/v4";
import { createHash } from "node:crypto";

export const GALLERY_LIMIT = 8;
const pairSchema = z.object({
  version: z.literal(1),
  position: z.number().int().min(1).max(GALLERY_LIMIT),
  originalObjectPath: z.string().min(1),
  originalPhotoUrl: z.url(),
  adaptationNotes: z.string(),
});

export function galleryPair(evidence: unknown) {
  if (!evidence || typeof evidence !== "object") return null;
  const parsed = pairSchema.safeParse((evidence as Record<string, unknown>).galleryPair);
  return parsed.success ? parsed.data : null;
}

export function originalImageUrl(id: string, objectPath: string) {
  const revision = createHash("sha256").update(objectPath).digest("hex").slice(0, 12);
  return `/api/explore/styles/${encodeURIComponent(id)}/original-image?v=${revision}`;
}

export function selectGalleryPairs<T extends { origin: string; objectPath: string | null; evidence: unknown }>(rows: T[]) {
  return rows.filter((row) => row.origin === "x" && row.objectPath && galleryPair(row.evidence))
    .sort((a, b) => galleryPair(a.evidence)!.position - galleryPair(b.evidence)!.position)
    .slice(0, GALLERY_LIMIT);
}
