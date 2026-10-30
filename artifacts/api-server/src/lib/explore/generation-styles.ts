import { db, exploreStylesTable } from "@workspace/db";
import { and, desc, eq } from "drizzle-orm";
import { STYLES, type Style } from "../../routes/itinerary/styles";
import { sampleImageUrl } from "./sample-image-url";

function asGenerationStyle(row: typeof exploreStylesTable.$inferSelect): Style {
  return {
    id: row.id,
    promptSuffix: row.adaptedPrompt,
    previewEmoji: "",
    previewImageUrl: sampleImageUrl(row.id, row.objectPath),
    origin: row.origin === "curated" ? "curated" : "x",
    translations: { en: { name: row.title, description: row.description } },
  };
}

export async function listGenerationStyles(): Promise<Style[]> {
  const published = await db.select().from(exploreStylesTable)
    .where(eq(exploreStylesTable.status, "ready"))
    .orderBy(desc(exploreStylesTable.discoveredAt), desc(exploreStylesTable.score)).limit(60);
  return [...STYLES.map((s) => ({ ...s, origin: "preset" as const })), ...published.map(asGenerationStyle)];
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
