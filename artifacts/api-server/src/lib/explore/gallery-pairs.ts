import { z } from "zod/v4";
import { createHash } from "node:crypto";

export const GALLERY_LIMIT = 8;
const pairSchema = z.object({
  version: z.literal(1),
  position: z.number().int().min(1).max(GALLERY_LIMIT),
  originalObjectPath: z.string().min(1),
  originalPhotoUrl: z.url(),
  adaptationNotes: z.string(),
  selectedAt: z.iso.datetime().optional(),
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

export function listGalleryPairs<T extends { id?: string; origin: string; objectPath: string | null; evidence: unknown }>(rows: T[]) {
  const seen = new Set<string>();
  return rows.filter((row) => row.origin === "x" && row.objectPath && galleryPair(row.evidence))
    .filter((row) => {
      if (!row.id) return true;
      if (seen.has(row.id)) return false;
      seen.add(row.id);
      return true;
    })
    .sort((a, b) => {
      const first = galleryPair(a.evidence)!;
      const second = galleryPair(b.evidence)!;
      return Date.parse(second.selectedAt ?? "1970-01-01T00:00:00Z") -
        Date.parse(first.selectedAt ?? "1970-01-01T00:00:00Z") || first.position - second.position;
    });
}

export function selectGalleryPairs<T extends { id?: string; origin: string; objectPath: string | null; evidence: unknown }>(rows: T[]) {
  return listGalleryPairs(rows).slice(0, GALLERY_LIMIT);
}
