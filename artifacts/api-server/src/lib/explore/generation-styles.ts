import { db, exploreStylesTable } from "@workspace/db";
import { and, desc, eq, isNotNull, or, sql } from "drizzle-orm";
import { STYLES, type Style } from "../../routes/itinerary/styles";
import { sampleImageUrl } from "./sample-image-url";
import { galleryPair, originalImageUrl, listGalleryPairs } from "./gallery-pairs";

function asGenerationStyle(row: typeof exploreStylesTable.$inferSelect): Style {
  return {
    id: row.id,
    promptSuffix: row.adaptedPrompt,
    previewEmoji: "",
    previewImageUrl: sampleImageUrl(row.id, row.objectPath),
    originalImageUrl: galleryPair(row.evidence)
      ? originalImageUrl(row.id, galleryPair(row.evidence)!.originalObjectPath) : undefined,
    origin: row.origin === "curated" ? "curated" : row.origin === "prompt" ? "prompt" : "x",
    translations: { en: { name: row.title, description: row.description } },
  };
}

export async function listGenerationStyles(): Promise<Style[]> {
  const published = await db.select().from(exploreStylesTable)
    .where(and(eq(exploreStylesTable.status, "ready"), or(eq(exploreStylesTable.origin, "curated"),
      and(eq(exploreStylesTable.origin, "prompt"), isNotNull(exploreStylesTable.objectPath)),
      and(isNotNull(exploreStylesTable.objectPath),
        sql`${exploreStylesTable.evidence}->'galleryPair' IS NOT NULL`))))
    .orderBy(desc(exploreStylesTable.discoveredAt), desc(exploreStylesTable.score));
  return [...STYLES.map((s) => ({ ...s, origin: "preset" as const })),
    ...published.filter((s) => s.origin === "curated").map(asGenerationStyle),
    ...published.filter((s) => s.origin === "prompt").map(asGenerationStyle),
    ...listGalleryPairs(published).map(asGenerationStyle)];
}

// The client supplies only an ID. Unpublished styles and arbitrary prompts
// cannot be injected into the generator via a gallery deep link.
export async function resolveGenerationStyle(id: string): Promise<Style | undefined> {
  const preset = STYLES.find((s) => s.id === id);
  if (preset) return preset;
  const [published] = await db.select().from(exploreStylesTable)
    .where(and(eq(exploreStylesTable.id, id), eq(exploreStylesTable.status, "ready"))).limit(1);
  return published ? asGenerationStyle(published) : undefined;
}
