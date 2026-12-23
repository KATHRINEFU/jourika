import { randomUUID } from "node:crypto";
import { db, exploreRunsTable, exploreStylesTable, exploreManualRunsTable } from "@workspace/db";
import { and, desc, eq, gt, isNotNull, lt, sql, or } from "drizzle-orm";
import { generateImageBuffer } from "@workspace/integrations-openai-ai-server/image";
import { batchProcess } from "@workspace/integrations-openai-ai-server/batch";
import { logger } from "../logger";
import { adaptPrompt, SAMPLE_ITINERARY, SAMPLE_LAYOUT } from "./adapt-prompt";
import { promptSources, publicFailure, XAccessError, XConnectionError } from "./x-discovery";
import { storeSample } from "./sample-storage";
import { collectStyleResearch, readObservations, storeObservation } from "./research";
import { rankStyleEvidence, type TrendEvidence } from "./trend-ranking";
import { RESEARCH_LIMITS, reserveResearchCall, ResearchBudgetError } from "./research-budget";
import { ADVISORY_MAP_CHECKS, passesMapQuality, reviewGeneratedMap } from "./visual-review";
import { sampleImageUrl } from "./sample-image-url";
import { galleryPair, originalImageUrl } from "./gallery-pairs";
import { RUN_STALE_MS, persistRunResult } from "./run-recovery";
import { ExploreValidationDiagnostics } from "./validation-diagnostics";
import { prepareGallerySource, publicationPair } from "./gallery-publication";

export const DAILY_LIMIT = 3;
export const RANKING_DESCRIPTION =
  "Sampled style discovery, not an X-wide trends chart. Up to 50 posts searched and 16 visually reviewed. Scores: creator spread 40%, measured growth 30%, adjusted engagement 20%, freshness 10%. Trend labels require collection history; published prompts and AI-assisted map checks are separate gates.";

export function utcDay(now = new Date()) {
  return now.toISOString().slice(0, 10);
}
// Automatic X discovery runs once a week to keep X API spend low.
// 1 = Monday (UTC), i.e. Sunday afternoon in US time zones. Admin retries still work any day.
export const REFRESH_WEEKDAY_UTC = 1;
export function isScheduledRefreshDay(now = new Date()) {
  return now.getUTCDay() === REFRESH_WEEKDAY_UTC;
}
export function nextRefreshDate(now = new Date()) {
  const next = new Date(`${utcDay(now)}T00:00:00.000Z`);
  do next.setUTCDate(next.getUTCDate() + 1);
  while (next.getUTCDay() !== REFRESH_WEEKDAY_UTC);
  return next;
}

class RunOwnershipLostError extends Error {}

// Expire abandoned claims in the database, not just in the public response.
// Never clear spent counters or automatically restart interrupted paid work.
async function recoverInterruptedRuns() {
  const cutoff = new Date(Date.now() - RUN_STALE_MS);
  const stale = await db.select().from(exploreRunsTable)
    .where(and(eq(exploreRunsTable.status, "running"), lt(exploreRunsTable.startedAt, cutoff)));
  for (const run of stale) {
    await persistRunResult(() => db.update(exploreRunsTable).set({
      status: run.generated ? "partial" : "error",
      message: "The refresh was interrupted. Existing samples and spent budgets are kept. An admin may retry discovery only if no image was attempted.",
      finishedAt: new Date(),
    }).where(and(eq(exploreRunsTable.day, run.day), eq(exploreRunsTable.status, "running"),
      lt(exploreRunsTable.startedAt, cutoff))));
  }
}

async function processRun(day: string, manual = false, recoveryPostIds?: string[], startedAt = new Date()) {
  const diagnostics = new ExploreValidationDiagnostics();
  const imageLimit = manual ? 1 : DAILY_LIMIT;
  type RunUpdate = Partial<Pick<typeof exploreRunsTable.$inferInsert,
    "status" | "message" | "generated" | "imageAttempts" | "finishedAt">>;
  const table = manual ? exploreManualRunsTable : exploreRunsTable;
  const owned = () => and(eq(table.day, day), eq(table.status, "running"), eq(table.startedAt, startedAt));
  const updateRun = (values: RunUpdate) => persistRunResult(() =>
    db.update(table).set(values).where(owned()));
  const reserveImageAttempt = async () => {
    // Fencing the claim by its start timestamp prevents an old worker resuming
    // after recovery from spending or overwriting a newer worker's result.
    const [claim] = await db.update(table).set({
      imageAttempts: sql`${table.imageAttempts} + 1`,
    }).where(and(owned(), lt(table.imageAttempts, imageLimit),
      gt(table.startedAt, new Date(Date.now() - RUN_STALE_MS))))
      .returning({ imageAttempts: table.imageAttempts });
    if (!claim) throw new RunOwnershipLostError("Refresh expired or image budget exhausted");
    return claim.imageAttempts;
  };
  let generated = 0;
  let attempts = 0;
  let failed = 0;
  let stopped = false;
  const recordSummary = () => {
    const validation = diagnostics.snapshot();
    logger.info({ day, manual, generated, imageAttempts: attempts, validation }, "Explore validation summary");
    return diagnostics.format();
  };
  try {
    if (!process.env.OPENAI_API_KEY) throw new Error("Explore requires the existing direct GPT Image 2.6 connection.");
    const research = await collectStyleResearch(day, manual ? {
      recoveryPostIds,
      onSelected: recoveryPostIds ? undefined : async (ids) => {
        await db.update(exploreManualRunsTable).set({ sourcePostIds: ids }).where(eq(exploreManualRunsTable.day, day));
      },
    } : undefined, diagnostics);
    diagnostics.count("eligibility", "prompt_candidates", research.eligible.length);
    const attemptedSources = new Set<string>();
    const catalogue = research.published.map((s) => `${s.title}: ${s.description}`);
    // Serial execution keeps paid generation bounded. The batch helper has no
    // retries here: one failed image still consumes a daily image attempt.
    await batchProcess(research.eligible, async ({ candidate, observation, evidence }) => {
      if (stopped || attempts >= imageLimit) {
        diagnostics.reject("eligibility", stopped ? "not_processed_after_run_error" : "image_attempt_limit");
        return;
      }
      const sourceKey = observation.imageHash || candidate.post.id;
      if (attemptedSources.has(sourceKey)) {
        diagnostics.reject("eligibility", "duplicate_artwork_in_run");
        return;
      }
      let failureStage: "prompt_lookup" | "prompt" | "style_insert" | "source_artwork" | "image_generation" |
        "image_quality" | "sample_storage" = "prompt_lookup";
      try {
        const sources = await promptSources(candidate, () => reserveResearchCall(day, "x"), diagnostics);
        diagnostics.count("prompt_lookup", "completed");
        failureStage = "prompt";
        const adapted = await adaptPrompt(sources, observation.visual,
          () => reserveResearchCall(day, "analysis"),
          (reason) => diagnostics.reject("prompt", reason),
          (reason) => diagnostics.count("prompt", `repair.${reason}`),
          { sourceReferenceAvailable: !!candidate.imageUrl,
            onWarning: (reason) => diagnostics.count("prompt", `warning.${reason}`) });
        if (!adapted) return;
        diagnostics.count("prompt", "accepted");
        observation.promptAvailable = true;
        await storeObservation(observation);
        const id = randomUUID();
        failureStage = "style_insert";
        const [inserted] = await db.insert(exploreStylesTable).values({
          id,
          postId: candidate.post.id,
          title: adapted.title,
          description: adapted.description,
          author: candidate.author,
          // If the prompt was shared in a reply, attribution points at that
          // exact public prompt rather than pretending it was in the root post.
          sourceUrl: `https://x.com/${candidate.author}/status/${candidate.post.id}`,
          promptSourceUrl: `https://x.com/${candidate.author}/status/${adapted.sourceId}`,
          originalPrompt: adapted.originalPrompt,
          adaptedPrompt: adapted.adaptedPrompt,
          sampleItinerary: SAMPLE_ITINERARY,
          likes: candidate.post.public_metrics?.like_count || 0,
          reposts: candidate.post.public_metrics?.retweet_count || 0,
          score: evidence.score,
          evidence: { ...evidence, promptAvailable: true },
        }).onConflictDoNothing().returning({ id: exploreStylesTable.id });
        if (!inserted) {
          diagnostics.reject("style_insert", "post_already_exists");
          return;
        }
        attemptedSources.add(sourceKey);
        try {
          failureStage = "source_artwork";
          const source = await prepareGallerySource(candidate, observation.imageHash);
          diagnostics.count("source_artwork", "saved");
          // Reserve the QA slot before spending on an image.
          failureStage = "image_generation";
          await reserveResearchCall(day, "analysis");
          attempts = await reserveImageAttempt();
          diagnostics.count("image_generation", "attempts");
          const image = await generateImageBuffer(
            `${SAMPLE_LAYOUT}\n\nITINERARY:\n${SAMPLE_ITINERARY}\n\nART DIRECTION:\n${adapted.adaptedPrompt}\n\nThe supplied original artwork is a STYLE reference only. Replace its subject with the required map, preserving its defining composition, materials, palette and marks. Do not copy source text, signatures or watermarks.\n\nFINAL CHECK: Draw a complete itinerary map, not the unrelated source subject. Geography and legibility override decoration.`,
            "1536x1152", "medium", { maxRetries: 0, timeout: 300000, referenceImage: source },
          );
          if (!image.length) throw new Error("Image generation returned no image.");
          // Retain paid output even if subsequent screening fails; never
          // regenerate merely to complete a missing source-to-map pairing.
          failureStage = "sample_storage";
          const objectPath = await storeSample(id, image);
          await db.update(exploreStylesTable).set({ objectPath }).where(eq(exploreStylesTable.id, id));
          failureStage = "image_quality";
          const quality = await reviewGeneratedMap(image,
            JSON.stringify({ adaptedPrompt: adapted.adaptedPrompt, observedVisualStyle: observation.visual,
              originalPrompt: adapted.originalPrompt, adaptationNotes: adapted.adaptationNotes }), catalogue, source);
          if (quality.distinctFromCatalogue === false) {
            diagnostics.count("image_quality", "warning.similar_catalogue_style");
          }
          for (const check of ADVISORY_MAP_CHECKS) {
            if (check !== "distinctFromCatalogue" && quality[check] === false) {
              diagnostics.count("image_quality", `warning.${check}`);
            }
          }
          if (!passesMapQuality(quality)) {
            diagnostics.reject("image_quality", "map_rejected");
            for (const [check, passed] of Object.entries(quality)) {
              if (check !== "reason" && passed === false) {
                diagnostics.count("image_quality", `failed_check.${check}`);
              }
            }
            await db.update(exploreStylesTable).set({
              status: "rejected", evidence: { ...evidence, promptAvailable: true, qualityChecked: false, quality },
            }).where(eq(exploreStylesTable.id, id));
            failed++;
            return;
          }
          const pair = publicationPair(source, adapted.adaptationNotes, generated + 1, startedAt.toISOString());
          await db.update(exploreStylesTable).set({
            objectPath, status: "ready", evidence: { ...evidence, promptAvailable: true, qualityChecked: true, quality,
              galleryPair: pair, sourceImageHash: source.hash, inputMode: "source-artwork-style-reference" },
          }).where(eq(exploreStylesTable.id, id));
          catalogue.push(`${adapted.title}: ${adapted.description}`);
          generated++;
          diagnostics.count("image_quality", "map_accepted");
          diagnostics.count("gallery_publication", "pair_published");
          await updateRun({ generated });
        } catch (error) {
          await db.update(exploreStylesTable).set({ status: "failed" }).where(eq(exploreStylesTable.id, id));
          throw error;
        }
      } catch (error) {
        failed++;
        diagnostics.reject(failureStage, error instanceof Error ? error.name || "unknown_error" : "unknown_error");
        logger.warn({ err: error, postId: candidate.post.id }, "Explore candidate failed");
        // Stop external calls after an access/rate-limit failure instead of
        // repeatedly hitting the same broken provider for later candidates.
        if (error instanceof XAccessError || error instanceof XConnectionError ||
          error instanceof ResearchBudgetError || error instanceof RunOwnershipLostError) {
          stopped = true;
          throw error;
        }
      }
    }, { concurrency: 1, retries: 0 });
    const validationSummary = recordSummary();
    await updateRun({
      status: failed ? "partial" : "success",
      message: failed
        ? `Published ${generated} samples. Some candidates could not be processed; no failed images are shown. ${validationSummary}`
        : generated
          ? `Published ${generated} new travel-map samples. ${validationSummary}`
          : `Research saved. No candidate passed every validation stage; existing samples are kept. ${validationSummary}`,
      generated,
      finishedAt: new Date(),
    });
  } catch (error) {
    if (error instanceof RunOwnershipLostError) {
      recordSummary();
      logger.warn({ day, manual }, "Explore worker stopped after its claim expired");
      return;
    }
    logger.error({ err: error }, "Explore daily refresh failed");
    const validationSummary = recordSummary();
    await updateRun({
      status: generated ? "partial" : "error",
      message: `${error instanceof ResearchBudgetError ? error.message : publicFailure(error)} ${validationSummary}`,
      generated,
      finishedAt: new Date(),
    });
  }
}

// Not exposed to public routes or the scheduler. Only the explicit CLI invokes
// this, after operator authorization. Daily search/analysis limits still apply.
export async function runOneTimeExploreTest(recoveryPostIds?: string[]) {
  const day = utcDay();
  const startedAt = new Date();
  await db.insert(exploreRunsTable).values({ day, status: "success",
    message: "Daily budget ledger initialized by an authorized manual test." }).onConflictDoNothing();
  const [daily] = await db.select().from(exploreRunsTable).where(eq(exploreRunsTable.day, day));
  if (daily?.status === "running") throw new Error("A daily discovery run is active; do not run concurrently.");
  if (recoveryPostIds) {
    const [existing] = await db.select().from(exploreManualRunsTable).where(eq(exploreManualRunsTable.day, day));
    if (!existing || !recoveryPostIds.length || recoveryPostIds.length > 4 ||
      recoveryPostIds.some((id) => !existing.sourcePostIds.includes(id)) || existing.status === "running") {
      throw new Error("Recovery must use at most four sources from this completed test.");
    }
    const [claim] = await db.update(exploreManualRunsTable).set({
      status: "running", startedAt, recoveryAttempts: sql`${exploreManualRunsTable.recoveryAttempts} + 1`,
    }).where(and(eq(exploreManualRunsTable.day, day), eq(exploreManualRunsTable.status, existing.status),
      eq(exploreManualRunsTable.imageAttempts, 0), lt(exploreManualRunsTable.recoveryAttempts, 1))).returning();
    if (!claim) throw new Error("Recovery was already used, or an image was already attempted; no further calls allowed.");
  } else {
    const [claim] = await db.insert(exploreManualRunsTable).values({ day, startedAt }).onConflictDoNothing().returning();
    if (!claim) throw new Error("The authorized one-image test was already claimed today; it will not be repeated.");
  }
  await processRun(day, true, recoveryPostIds, startedAt);
  const [result] = await db.select().from(exploreManualRunsTable).where(eq(exploreManualRunsTable.day, day));
  return result;
}

export async function refreshExplore(wait = false, retryDiscovery = false): Promise<"started" | "running" | "already-attempted"> {
  const day = utcDay();
  await recoverInterruptedRuns();
  // Explicit millisecond precision is important: JS Date cannot round-trip a
  // PostgreSQL default timestamp's microseconds for the fencing comparison.
  const startedAt = new Date();
  // A unique calendar-day row is also the cross-instance lock. Never repeat a
  // paid run after a restart or concurrent request.
  const [claim] = await db.insert(exploreRunsTable).values({ day, startedAt })
    .onConflictDoNothing().returning();
  if (!claim) {
    const [existing] = await db.select().from(exploreRunsTable).where(eq(exploreRunsTable.day, day));
    if (existing?.status === "running") return "running";
    if (!retryDiscovery) return "already-attempted";
    // Admin can recover from a failed or incomplete discovery without waiting
    // a full day, but only before image generation and when at least one search
    // slot remains. All spent research counters stay in place.
    const [retry] = await db.update(exploreRunsTable).set({
      status: "running", message: null, finishedAt: null, startedAt,
      discoveryRetries: sql`${exploreRunsTable.discoveryRetries} + 1`,
    }).where(and(
      eq(exploreRunsTable.day, day),
      or(
        eq(exploreRunsTable.status, "error"),
        and(eq(exploreRunsTable.status, "partial"), eq(exploreRunsTable.generated, 0)),
      ),
      eq(exploreRunsTable.imageAttempts, 0), lt(exploreRunsTable.discoveryRetries, 2),
      lt(exploreRunsTable.searchRequests, RESEARCH_LIMITS.searchRequests),
      lt(exploreRunsTable.xRequests, RESEARCH_LIMITS.totalXRequests),
      lt(exploreRunsTable.analysisRequests, RESEARCH_LIMITS.analysisCalls),
      lt(exploreRunsTable.startedAt, new Date(Date.now() - 60000)),
    )).returning();
    if (!retry) return "already-attempted";
  }
  const work = processRun(day, false, undefined, startedAt);
  if (wait) await work;
  else void work.catch((err) => logger.error({ err }, "Explore worker could not persist its result"));
  return "started";
}

export async function getExploreFeed() {
  const styles = await db.select().from(exploreStylesTable)
    .where(and(eq(exploreStylesTable.status, "ready"), or(
      and(eq(exploreStylesTable.origin, "x"), isNotNull(exploreStylesTable.objectPath),
        sql`${exploreStylesTable.evidence}->'galleryPair' IS NOT NULL`),
      and(eq(exploreStylesTable.origin, "prompt"), isNotNull(exploreStylesTable.objectPath)),
    )))
    .orderBy(desc(exploreStylesTable.discoveredAt), desc(exploreStylesTable.score));
  const [latest] = await db.select().from(exploreRunsTable).orderBy(desc(exploreRunsTable.day)).limit(1);
  const [successful] = await db.select().from(exploreRunsTable).where(or(
    eq(exploreRunsTable.status, "success"),
    and(eq(exploreRunsTable.status, "partial"), gt(exploreRunsTable.generated, 0)),
  ))
    .orderBy(desc(exploreRunsTable.day)).limit(1);
  const interrupted = latest?.status === "running" &&
    Date.now() - latest.startedAt.getTime() > RUN_STALE_MS;
  const publishedKeys = new Set(styles.filter((style) => style.origin === "x").flatMap((style) => {
    const evidence = style.evidence as { styleKey?: string } | null;
    return evidence?.styleKey ? [evidence.styleKey] : [];
  }));
  return {
    styles: styles.filter((style) => style.origin === "prompt" || !!galleryPair(style.evidence))
      .map(({ objectPath, status: _status, postId: _postId, discoveredAt, ...style }) => {
        const pair = galleryPair(style.evidence);
        return {
          ...style,
          author: style.author || undefined,
          sourceUrl: style.sourceUrl || undefined,
          promptSourceUrl: style.promptSourceUrl || undefined,
          evidence: style.evidence && "styleKey" in (style.evidence as object) ? style.evidence as TrendEvidence : undefined,
          imageUrl: sampleImageUrl(style.id, objectPath),
          ...(pair ? {
            originalImageUrl: originalImageUrl(style.id, pair.originalObjectPath),
            adaptationNotes: pair.adaptationNotes,
          } : {}),
          discoveredAt: discoveredAt.toISOString(),
        };
      }),
    status: interrupted ? "error" : latest?.status || "idle",
    lastAttemptAt: latest?.startedAt.toISOString() || null,
    lastSuccessAt: successful?.finishedAt?.toISOString() || null,
    nextRefreshAt: nextRefreshDate().toISOString(),
    message: interrupted ? "The last refresh was interrupted. Existing samples are kept; the next daily run will try again." : latest?.message || null,
    dailyLimit: DAILY_LIMIT,
    rankingDescription: RANKING_DESCRIPTION,
    discoveries: rankStyleEvidence(await readObservations()).filter((entry) => !publishedKeys.has(entry.styleKey)),
    researchLimits: RESEARCH_LIMITS,
  };
}

export function startExploreScheduler() {
  const tick = () => {
    if (!isScheduledRefreshDay()) return;
    void refreshExplore().catch((err) => logger.error({ err }, "Explore scheduler could not claim daily refresh"));
  };
  tick();
  const timer = setInterval(tick, 10 * 60 * 1000);
  timer.unref();
}
