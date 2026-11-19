import { db, exploreManualRunsTable, exploreManualStyleTestsTable, exploreRunsTable, exploreStylesTable } from "@workspace/db";
import { and, desc, eq, lt, sql } from "drizzle-orm";
import { generateImageBuffer } from "@workspace/integrations-openai-ai-server/image";
import { adaptPrompt, SAMPLE_ITINERARY, SAMPLE_LAYOUT } from "./adapt-prompt";
import { prepareGallerySource } from "./gallery-publication";
import { galleryPair } from "./gallery-pairs";
import { lookupReviewCandidates, promptSources, xStatusIdFromUrl, type Candidate } from "./x-discovery";
import { reserveResearchCall, ResearchBudgetError } from "./research-budget";
import { passesMapQuality, reviewGeneratedMap, reviewSourceVisual, type MapQuality } from "./visual-review";
import { getSampleFile, storeSample } from "./sample-storage";
import type { VisualStyle } from "./trend-ranking";

const RESULT_ID = "latest";
const RESULT_IMAGE_ID = "manual-style-test-latest";
const MAX_PROMPT_LENGTH = 8_000;
const IMAGE_SIZE = "1536x1152";

export type ManualStyleTestInput =
  | { type: "prompt"; value: string }
  | { type: "x-url"; value: string };

export function validateManualStyleTestInput(input: unknown): ManualStyleTestInput {
  if (!input || typeof input !== "object") throw new Error("Choose a prompt or X post URL.");
  const value = input as { type?: unknown; value?: unknown };
  if (value.type !== "prompt" && value.type !== "x-url") {
    throw new Error("Choose a prompt or X post URL.");
  }
  if (typeof value.value !== "string") throw new Error("Enter a prompt or X post URL.");
  const text = value.value.trim();
  if (value.type === "prompt") {
    if (text.length < 40) throw new Error("A prompt must contain at least 40 characters.");
    if (text.length > MAX_PROMPT_LENGTH) throw new Error(`Prompts must be ${MAX_PROMPT_LENGTH.toLocaleString()} characters or fewer.`);
  } else {
    if (text.length > 2_048) throw new Error("X post URLs must be 2,048 characters or fewer.");
    xStatusIdFromUrl(text);
  }
  return { type: value.type, value: text };
}

function currentUtcDay() {
  return new Date().toISOString().slice(0, 10);
}

function safeMessage(error: unknown) {
  if (error instanceof ResearchBudgetError) return error.message;
  if (error instanceof Error && error.message) return error.message.slice(0, 600);
  return "The test could not finish. Check the API server logs.";
}

async function updateResult(values: Partial<typeof exploreManualStyleTestsTable.$inferInsert>) {
  await db.update(exploreManualStyleTestsTable).set(values).where(eq(exploreManualStyleTestsTable.id, RESULT_ID));
}

async function finishLedger(day: string, status: string, message: string, generated = 0) {
  await db.update(exploreManualRunsTable).set({
    status, message, generated, finishedAt: new Date(),
  }).where(eq(exploreManualRunsTable.day, day));
}

async function runManualStyleTest(day: string, input: ManualStyleTestInput) {
  try {
    if (!process.env.OPENAI_API_KEY) throw new Error("The image-generation service is not configured.");
    let visual: VisualStyle | undefined;
    let candidate: Candidate | undefined;
    let sources: { id: string; text: string }[];
    let sourceArtwork: Awaited<ReturnType<typeof prepareGallerySource>> | undefined;
    let sourceImageHash: string | undefined;
    let sourceImageUrl: string | undefined;
    let sourcePostUrl: string | undefined;
    let promptSourceUrl: string | undefined;
    let sourceAuthor: string | undefined;

    if (input.type === "x-url") {
      const postId = xStatusIdFromUrl(input.value);
      const candidates = await lookupReviewCandidates([postId], () => reserveResearchCall(day, "x"));
      candidate = candidates[0];
      if (!candidate?.imageUrl || !candidate.post.author_id) {
        throw new Error("That X post has no accessible image to review.");
      }
      const reviewed = await (async () => {
        await reserveResearchCall(day, "analysis");
        return reviewSourceVisual(candidate!);
      })();
      if (!reviewed) throw new Error("The X image did not pass source-artwork screening.");
      visual = reviewed.visual;
      sourceImageHash = reviewed.imageHash;
      sources = await promptSources(candidate, () => reserveResearchCall(day, "x"));
      sourceImageUrl = candidate.imageUrl;
      sourceAuthor = candidate.author;
      sourcePostUrl = `https://x.com/${candidate.author}/status/${candidate.post.id}`;
    } else {
      sources = [{ id: "admin-prompt", text: input.value }];
    }

    const rejectionReasons: string[] = [];
    const adapted = await adaptPrompt(
      sources,
      visual,
      () => reserveResearchCall(day, "analysis"),
      (reason) => rejectionReasons.push(reason),
      (reason) => rejectionReasons.push(`repair:${reason}`),
      {
        sourceReferenceAvailable: !!candidate?.imageUrl,
        manualPrompt: input.type === "prompt",
      },
    );
    if (!adapted) {
      const reason = rejectionReasons.at(-1);
      throw new Error(reason
        ? `Prompt did not pass eligibility checks (${reason.replace(/_/g, " ")}).`
        : "Prompt did not pass eligibility checks.");
    }

    if (candidate && visual) {
      sourceArtwork = await prepareGallerySource(candidate, sourceImageHash ?? "");
      // Recheck the exact saved artwork against the screened visual input.
      if (!sourceArtwork.bytes.length) throw new Error("The screened X artwork is no longer available.");
      promptSourceUrl = `https://x.com/${candidate.author}/status/${adapted.sourceId}`;
    }

    const [catalogueRows] = await Promise.all([
      db.select({ title: exploreStylesTable.title, description: exploreStylesTable.description })
        .from(exploreStylesTable).where(eq(exploreStylesTable.status, "ready"))
        .orderBy(desc(exploreStylesTable.discoveredAt)).limit(60),
    ]);
    const catalogue = catalogueRows.map((style) => `${style.title}: ${style.description}`);
    const mapPrompt = [
      SAMPLE_LAYOUT,
      `ITINERARY:\n${SAMPLE_ITINERARY}`,
      `ART DIRECTION:\n${adapted.adaptedPrompt}`,
      sourceArtwork
        ? "The supplied X artwork is a style-only reference. Replace its subject with the required travel map; preserve the transferable composition, materials, palette, and marks. Do not copy its text, logos, or characters."
        : "There is no source image. Follow the adapted art direction while making the complete travel map the subject.",
      "FINAL CHECK: Draw the complete itinerary map, not the unrelated source subject. Geography and label readability take priority over decoration.",
    ].join("\n\n");

    await updateResult({
      title: adapted.title,
      description: adapted.description,
      originalPrompt: adapted.originalPrompt,
      adaptedPrompt: adapted.adaptedPrompt,
      adaptationNotes: adapted.adaptationNotes,
      sourcePostUrl,
      promptSourceUrl,
      sourceImageUrl,
      sourceObjectPath: sourceArtwork?.originalObjectPath,
      sourceAuthor,
      message: "Eligible prompt adapted. Generating one test map.",
    });

    // Reserve QA capacity before the non-retryable image attempt.
    await reserveResearchCall(day, "analysis");
    const [claim] = await db.update(exploreManualRunsTable).set({
      imageAttempts: sql`${exploreManualRunsTable.imageAttempts} + 1`,
    }).where(and(
      eq(exploreManualRunsTable.day, day),
      eq(exploreManualRunsTable.status, "running"),
      lt(exploreManualRunsTable.imageAttempts, 1),
    )).returning({ imageAttempts: exploreManualRunsTable.imageAttempts });
    if (!claim) throw new Error("The daily manual image attempt has already been used.");

    const image = await generateImageBuffer(mapPrompt, IMAGE_SIZE, "medium", {
      maxRetries: 0,
      timeout: 300_000,
      ...(sourceArtwork ? { referenceImage: sourceArtwork } : {}),
    });
    if (!image.length) throw new Error("Image generation returned no image.");
    const objectPath = await storeSample(RESULT_IMAGE_ID, image);
    await updateResult({ objectPath, message: "Map generated. Running final quality checks." });

    const quality = await reviewGeneratedMap(
      image,
      JSON.stringify({
        adaptedPrompt: adapted.adaptedPrompt,
        observedVisualStyle: visual,
        originalPrompt: adapted.originalPrompt,
        adaptationNotes: adapted.adaptationNotes,
      }),
      catalogue,
      sourceArtwork,
    );
    const passed = passesMapQuality(quality);
    const message = passed
      ? "Test map passed the AI-assisted safety, completeness, readability, route, geography, and style checks. It was not added to Explore."
      : `The test map was generated but did not pass every required AI-assisted check: ${quality.reason}`;
    await updateResult({
      status: passed ? "success" : "rejected",
      quality,
      message,
      finishedAt: new Date(),
    });
    await finishLedger(day, passed ? "success" : "partial", message, passed ? 1 : 0);
  } catch (error) {
    const message = safeMessage(error);
    await updateResult({ status: "error", message, finishedAt: new Date() }).catch(() => {});
    await finishLedger(day, "error", message).catch(() => {});
  }
}

export async function startManualStyleTest(rawInput: unknown) {
  const input = validateManualStyleTestInput(rawInput);
  const day = currentUtcDay();
  const startedAt = new Date();
  await db.insert(exploreRunsTable).values({
    day, status: "success", message: "Daily research ledger initialized by an admin map test.",
  }).onConflictDoNothing();
  const [daily] = await db.select().from(exploreRunsTable).where(eq(exploreRunsTable.day, day));
  if (daily?.status === "running") throw new Error("A daily Explore refresh is running. Try the test after it finishes.");

  const [claim] = await db.insert(exploreManualRunsTable).values({
    day, startedAt, status: "running", message: "Admin prompt-to-map test is running.",
  }).onConflictDoNothing().returning({ day: exploreManualRunsTable.day });
  if (!claim) throw new Error("Today's one-image admin test slot has already been used. Try again after UTC midnight.");

  try {
    await db.insert(exploreManualStyleTestsTable).values({
      id: RESULT_ID,
      day,
      status: "running",
      inputType: input.type,
      inputText: input.value,
      message: "Checking prompt eligibility.",
      startedAt,
    }).onConflictDoUpdate({
      target: exploreManualStyleTestsTable.id,
      set: {
        day, status: "running", inputType: input.type, inputText: input.value,
        sourcePostUrl: null, promptSourceUrl: null, sourceImageUrl: null, sourceObjectPath: null,
        sourceAuthor: null, title: null,
        description: null, originalPrompt: null, adaptedPrompt: null, adaptationNotes: null,
        objectPath: null, quality: null, message: "Checking prompt eligibility.",
        startedAt, finishedAt: null,
      },
    });
  } catch (error) {
    await finishLedger(day, "error", "The test could not be recorded; no image was attempted.").catch(() => {});
    throw error;
  }

  void runManualStyleTest(day, input);
  return { day, status: "running" };
}

export async function getManualStyleTestStatus() {
  const day = currentUtcDay();
  const [[initialTodayRun], [initialLatest]] = await Promise.all([
    db.select().from(exploreManualRunsTable).where(eq(exploreManualRunsTable.day, day)),
    db.select().from(exploreManualStyleTestsTable).where(eq(exploreManualStyleTestsTable.id, RESULT_ID)),
  ]);
  let todayRun = initialTodayRun;
  let latest = initialLatest;
  if (todayRun?.status === "running" && Date.now() - todayRun.startedAt.getTime() > 45 * 60_000) {
    const message = "The test was interrupted. Its spent image and research attempts are preserved; it will not be retried.";
    await finishLedger(day, "error", message);
    todayRun = { ...todayRun, status: "error", message, finishedAt: new Date() };
    if (latest?.day === day && latest.status === "running") {
      await updateResult({ status: "error", message, finishedAt: new Date() });
      latest = { ...latest, status: "error", message, finishedAt: new Date() };
    }
  }
  return {
    usedToday: !!todayRun,
    todayStatus: todayRun?.status ?? null,
    todayMessage: todayRun?.message ?? null,
    result: latest ? {
      day: latest.day,
      status: latest.status,
      inputType: latest.inputType,
      inputText: latest.inputText,
      sourcePostUrl: latest.sourcePostUrl,
      promptSourceUrl: latest.promptSourceUrl,
      sourceImageUrl: latest.sourceImageUrl,
      sourceAuthor: latest.sourceAuthor,
      title: latest.title,
      description: latest.description,
      originalPrompt: latest.originalPrompt,
      adaptedPrompt: latest.adaptedPrompt,
      adaptationNotes: latest.adaptationNotes,
      quality: latest.quality,
      message: latest.message,
      startedAt: latest.startedAt.toISOString(),
      finishedAt: latest.finishedAt?.toISOString() ?? null,
      mapUrl: latest.objectPath ? "/api/admin/explore/test/map" : null,
      galleryPublished: latest.status === "success" ? await isManualStyleTestPublished(latest.day) : false,
    } : null,
  };
}

function manualStylePostId(day: string) {
  return `admin-style-test:${day}`;
}

async function isManualStyleTestPublished(day: string) {
  const [published] = await db.select({ id: exploreStylesTable.id }).from(exploreStylesTable)
    .where(eq(exploreStylesTable.postId, manualStylePostId(day))).limit(1);
  return !!published;
}

export async function publishManualStyleTest() {
  const [latest] = await db.select().from(exploreManualStyleTestsTable)
    .where(eq(exploreManualStyleTestsTable.id, RESULT_ID));
  if (!latest || latest.status !== "success" || !latest.objectPath || !latest.title ||
      !latest.description || !latest.originalPrompt || !latest.adaptedPrompt) {
    throw new Error("Only a completed test that passed all required checks can be added to Explore.");
  }
  const quality = latest.quality as MapQuality | null;
  if (!quality || !passesMapQuality(quality)) {
    throw new Error("This test did not pass all required map checks.");
  }
  const file = getSampleFile(latest.objectPath);
  const [exists] = await file.exists();
  if (!exists) throw new Error("The generated map is no longer in storage.");

  const postId = manualStylePostId(latest.day);
  const [existing] = await db.select({ id: exploreStylesTable.id, status: exploreStylesTable.status })
    .from(exploreStylesTable).where(eq(exploreStylesTable.postId, postId)).limit(1);
  if (existing?.status === "ready") return { published: true, alreadyPublished: true, styleId: existing.id };
  if (existing) throw new Error("A gallery record for this test already exists but is not ready.");

  const isXSource = !!latest.sourcePostUrl && !!latest.sourceObjectPath && !!latest.sourceImageUrl;
  const selectedAt = (latest.finishedAt ?? new Date()).toISOString();
  const pair = isXSource ? galleryPair({ galleryPair: {
    version: 1,
    position: 1,
    selectedAt,
    adaptationNotes: latest.adaptationNotes ?? "",
    originalObjectPath: latest.sourceObjectPath,
    originalPhotoUrl: latest.sourceImageUrl,
  } }) : null;
  if (isXSource && !pair) throw new Error("The screened X artwork could not be paired with the test map.");

  const id = `admin-style-test-${latest.day}`;
  const [inserted] = await db.insert(exploreStylesTable).values({
    id,
    postId,
    origin: isXSource ? "x" : "prompt",
    title: latest.title,
    description: latest.description,
    author: latest.sourceAuthor ?? "Jourika",
    sourceUrl: latest.sourcePostUrl ?? "",
    promptSourceUrl: latest.promptSourceUrl ?? latest.sourcePostUrl ?? "",
    originalPrompt: latest.originalPrompt,
    adaptedPrompt: latest.adaptedPrompt,
    sampleItinerary: SAMPLE_ITINERARY,
    objectPath: latest.objectPath,
    likes: 0,
    reposts: 0,
    score: 0,
    status: "ready",
    evidence: {
      qualityChecked: true,
      quality,
      adminApproved: true,
      inputMode: isXSource ? "x-source" : "prompt-only",
      ...(pair ? { galleryPair: pair } : {}),
    },
  }).onConflictDoNothing().returning({ id: exploreStylesTable.id });
  if (inserted) return { published: true, alreadyPublished: false, styleId: inserted.id };

  const [conflict] = await db.select({ id: exploreStylesTable.id, status: exploreStylesTable.status })
    .from(exploreStylesTable).where(eq(exploreStylesTable.postId, postId)).limit(1);
  if (conflict?.status === "ready") return { published: true, alreadyPublished: true, styleId: conflict.id };
  throw new Error("The test could not be added to Explore.");
}

export async function getManualStyleTestMapFile() {
  const [latest] = await db.select().from(exploreManualStyleTestsTable)
    .where(eq(exploreManualStyleTestsTable.id, RESULT_ID));
  if (!latest?.objectPath) return null;
  return getSampleFile(latest.objectPath);
}

