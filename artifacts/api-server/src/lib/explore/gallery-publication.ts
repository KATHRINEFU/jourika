import type { Candidate } from "./x-discovery";
import { readPublicPhoto } from "./visual-review";
import { getSampleFile, sampleObjectPath } from "./sample-storage";
import { galleryPair } from "./gallery-pairs";

// Use the exact artwork that passed source screening, never unrelated art or a
// newer replacement at the same URL. Both sides of a public pair are durable.
export async function prepareGallerySource(candidate: Candidate, expectedHash: string) {
  if (!candidate.imageUrl || !expectedHash) throw new Error("Reviewed source artwork is required.");
  const photo = await readPublicPhoto(candidate.imageUrl);
  if (photo.hash !== expectedHash) throw new Error("Source artwork changed since visual review.");
  const extension = photo.mime === "image/png" ? "png" : photo.mime === "image/webp" ? "webp" : "jpg";
  const originalObjectPath = sampleObjectPath(`original-${candidate.post.id}-${photo.hash.slice(0, 12)}`)
    .replace(/\.png$/, `.${extension}`);
  await getSampleFile(originalObjectPath).save(photo.bytes, {
    resumable: false,
    metadata: { contentType: photo.mime, cacheControl: "public, max-age=86400" },
  });
  return { ...photo, originalObjectPath, originalPhotoUrl: candidate.imageUrl };
}

export type GallerySource = Awaited<ReturnType<typeof prepareGallerySource>>;

export function publicationPair(source: GallerySource, adaptationNotes: string, position: number, selectedAt: string) {
  const pair = galleryPair({ galleryPair: {
    version: 1, position, selectedAt, adaptationNotes,
    originalObjectPath: source.originalObjectPath, originalPhotoUrl: source.originalPhotoUrl,
  } });
  if (!pair) throw new Error("Invalid original-to-map gallery pair.");
  return pair;
}
