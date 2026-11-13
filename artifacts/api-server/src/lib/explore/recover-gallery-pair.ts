import { db, exploreStylesTable, exploreObservationsTable, exploreRunsTable } from "@workspace/db";
import { and, eq } from "drizzle-orm";
import { lookupReviewCandidates } from "./x-discovery";
import { reserveResearchCall } from "./research-budget";
import { prepareGallerySource, publicationPair } from "./gallery-publication";
import { getSampleFile } from "./sample-storage";
import { passesMapQuality, reviewGeneratedMap } from "./visual-review";
import { galleryPair } from "./gallery-pairs";
import { persistRunResult } from "./run-recovery";
import type { Observation } from "./trend-ranking";

// Explicit development-only operation. One durable claim per existing map;
// never searches, adapts prompts, generates images, resets counters or retries.
export async function recoverSavedGalleryPair(styleId: string) {
  if (process.env.NODE_ENV === "production") throw new Error("Saved-pair recovery is development-only.");
  const [style] = await db.select().from(exploreStylesTable).where(eq(exploreStylesTable.id, styleId));
  if (!style || style.origin !== "x" || style.status !== "ready" || !style.objectPath) {
    throw new Error("A saved, ready X map is required.");
  }
  const expectedObjectPath = style.objectPath;
  const expectedAdaptedPrompt = style.adaptedPrompt;
  if (galleryPair(style.evidence)) return { status: "already-paired", styleId };
  const evidence = style.evidence as Record<string, unknown> | null;
  if (evidence?.promptAvailable !== true || evidence?.qualityChecked !== true || !style.originalPrompt || !style.promptSourceUrl) {
    throw new Error("Published-prompt provenance and the existing map-quality check are required.");
  }
  const [stored] = await db.select().from(exploreObservationsTable)
    .where(eq(exploreObservationsTable.postId, style.postId));
  const observation = stored?.evidence as Observation | undefined;
  if (!observation?.imageHash || observation.author !== style.author || observation.promptAvailable !== true) {
    throw new Error("The original screened source observation is required.");
  }
  const day = new Date().toISOString().slice(0, 10);
  const [daily] = await db.select().from(exploreRunsTable).where(eq(exploreRunsTable.day, day));
  if (!daily || daily.status === "running") throw new Error("Wait until today's daily research run has completed.");
  const claimId = `saved-pair-review-${styleId}`;
  const [claim] = await db.insert(exploreStylesTable).values({
    id: claimId, postId: `saved-pair-review:${styleId}`, origin: "system", status: "pair-reviewing",
    title: "Saved source-to-map review", description: "One review of an existing map; no image generation.",
    author: "Jourika", sourceUrl: style.sourceUrl, promptSourceUrl: style.promptSourceUrl,
    originalPrompt: "", adaptedPrompt: "", sampleItinerary: style.sampleItinerary,
    evidence: { kind: "saved-pair-review", sourceStyleId: styleId, reviewAttempts: 1, imageAttempts: 0, day },
  }).onConflictDoNothing().returning({ id: exploreStylesTable.id });
  if (!claim) throw new Error("This saved map's one-time pair review was already claimed; no automatic retry.");
  const finish = (status: string, extra: Record<string, unknown>) => persistRunResult(() =>
    db.update(exploreStylesTable).set({ status, evidence: {
      kind: "saved-pair-review", sourceStyleId: styleId, reviewAttempts: 1, imageAttempts: 0, day, ...extra,
    } }).where(eq(exploreStylesTable.id, claimId)));
  try {
    const candidates = await lookupReviewCandidates([style.postId], () => reserveResearchCall(day, "x"));
    const candidate = candidates.find((entry) => entry.post.id === style.postId &&
      entry.post.author_id === observation.authorId && entry.author === style.author);
    if (!candidate) throw new Error("The exact original X artwork and author could not be retrieved.");
    const source = await prepareGallerySource(candidate, observation.imageHash);
    const [image] = await getSampleFile(expectedObjectPath).download();
    const catalogue = (await db.select().from(exploreStylesTable).where(eq(exploreStylesTable.status, "ready")))
      .filter((row) => row.id !== styleId).map((row) => `${row.title}: ${row.description}`);
    await reserveResearchCall(day, "analysis");
    const quality = await reviewGeneratedMap(image,
      JSON.stringify({ originalPrompt: style.originalPrompt, adaptedPrompt: style.adaptedPrompt,
        observedVisualStyle: observation.visual }), catalogue, source);
    if (!passesMapQuality(quality)) {
      await finish("pair-rejected", { quality });
      return { status: "rejected", styleId, quality };
    }
    const pair = publicationPair(source,
      "Existing saved map compared with the original X artwork. The source subject is replaced with the Kyoto itinerary; no map was regenerated.",
      1, new Date().toISOString());
    // Do not overwrite a map or prompt edited during the external review.
    const updated = await db.update(exploreStylesTable).set({
      evidence: { ...evidence, quality, qualityChecked: true, galleryPair: pair, pairReview: "saved-map-no-regeneration" },
    }).where(and(eq(exploreStylesTable.id, styleId), eq(exploreStylesTable.status, "ready"),
      eq(exploreStylesTable.objectPath, expectedObjectPath), eq(exploreStylesTable.adaptedPrompt, expectedAdaptedPrompt)))
      .returning({ id: exploreStylesTable.id });
    if (!updated.length) throw new Error("Saved map changed during review; publication was not applied.");
    await finish("pair-ready", { quality, galleryPair: pair });
    return { status: "published", styleId, quality };
  } catch (error) {
    await finish("pair-failed", { failure: error instanceof Error ? error.message : "Unknown failure" });
    throw error;
  }
}
