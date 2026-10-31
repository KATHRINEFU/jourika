import { db, exploreStylesTable } from "@workspace/db";
import { and, eq } from "drizzle-orm";
import { generateImageBuffer } from "@workspace/integrations-openai-ai-server/image";
import { batchProcess } from "@workspace/integrations-openai-ai-server/batch";
import { logger } from "../logger";
import { SAMPLE_ITINERARY, SAMPLE_LAYOUT } from "./adapt-prompt";
import { CURATED_STYLES, curatedPrompt } from "./curated-styles";
import { getSampleFile, sampleObjectPath, storeSample } from "./sample-storage";

function curatedRecord(style: typeof CURATED_STYLES[number]) {
  return {
    id: `explore-curated-${style.slug}`,
    postId: `curated:${style.slug}`,
    origin: "curated",
    title: style.title,
    description: style.description,
    author: "Jourika",
    sourceUrl: "",
    promptSourceUrl: "",
    originalPrompt: "",
    adaptedPrompt: curatedPrompt(style),
    sampleItinerary: SAMPLE_ITINERARY,
  };
}

// A published app can have a different database from development. Restore
// catalogue metadata only for existing generated objects; never regenerate
// paid samples on startup or when a public visitor opens the gallery.
export async function registerExistingCuratedSamples() {
  const existing = new Set((await db.select({ id: exploreStylesTable.id }).from(exploreStylesTable))
    .map((row) => row.id));
  let registered = 0;
  for (const style of CURATED_STYLES) {
    const record = curatedRecord(style);
    if (existing.has(record.id)) continue;
    const objectPath = sampleObjectPath(record.id);
    const [exists] = await getSampleFile(objectPath).exists();
    if (!exists) continue;
    await db.insert(exploreStylesTable).values({ ...record, objectPath, status: "ready" }).onConflictDoNothing();
    registered++;
  }
  if (registered) logger.info({ registered }, "Registered existing curated gallery samples without image generation");
}

// Explicit one-time gallery setup, not an automatic daily refresh. The user
// requested one sample per style. Never called from public routes/scheduler.
// Fixed catalogue + atomic state transition = at most eight paid attempts,
// even if this command runs concurrently or is restarted.
export async function seedCuratedGallery() {
  if (!process.env.OPENAI_API_KEY) throw new Error("The curated gallery requires direct GPT Image 2 access.");
  for (const style of CURATED_STYLES) {
    await db.insert(exploreStylesTable).values(curatedRecord(style)).onConflictDoNothing();
  }
  let failed = 0;
  await batchProcess([...CURATED_STYLES], async (style) => {
    const id = `explore-curated-${style.slug}`;
    const [claim] = await db.update(exploreStylesTable).set({ status: "generating" })
      .where(and(eq(exploreStylesTable.id, id), eq(exploreStylesTable.status, "pending"))).returning();
    if (!claim) {
      logger.info({ style: style.slug }, "Curated sample already attempted; no paid retry");
      return;
    }
    try {
      logger.info({ style: style.slug }, "Generating curated itinerary sample");
      const image = await generateImageBuffer(
        `${SAMPLE_LAYOUT}\n\nSAMPLE ITINERARY:\n${SAMPLE_ITINERARY}\n\n${claim.adaptedPrompt}`,
        "1536x1152", "medium", { maxRetries: 0, timeout: 300000 },
      );
      if (!image.length) throw new Error("Image generation returned no image.");
      const objectPath = await storeSample(id, image);
      await db.update(exploreStylesTable).set({ objectPath, status: "ready" }).where(eq(exploreStylesTable.id, id));
      logger.info({ style: style.slug, bytes: image.length }, "Curated sample published");
    } catch (err) {
      failed++;
      await db.update(exploreStylesTable).set({ status: "failed" }).where(eq(exploreStylesTable.id, id));
      logger.error({ err, style: style.slug }, "Curated sample failed");
    }
  }, { concurrency: 2, retries: 0 });
  if (failed) throw new Error(`${failed} curated samples failed. No automatic paid retries were made.`);
}
