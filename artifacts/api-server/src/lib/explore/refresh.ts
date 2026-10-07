import { randomUUID } from "node:crypto";
import { db, exploreRunsTable, exploreStylesTable } from "@workspace/db";
import { and, desc, eq, gt, lt, sql, or } from "drizzle-orm";
import { generateImageBuffer } from "@workspace/integrations-openai-ai-server/image";
import { batchProcess } from "@workspace/integrations-openai-ai-server/batch";
import { logger } from "../logger";
import { adaptPrompt, SAMPLE_ITINERARY, SAMPLE_LAYOUT } from "./adapt-prompt";
import { discoverCandidates, promptSources, publicFailure, XAccessError } from "./x-discovery";
import { storeSample } from "./sample-storage";

export const DAILY_LIMIT = 3;
export const RANKING_DESCRIPTION =
  "Ranked among up to 100 matching X posts from the last 7 days: likes + 3× reposts + 2× quotes + 2× bookmarks. Not an X-wide trends ranking.";

export function utcDay(now = new Date()) {
  return now.toISOString().slice(0, 10);
}
export function nextRefreshDate(now = new Date()) {
  const next = new Date(`${utcDay(now)}T00:00:00.000Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next;
}

async function processRun(day: string) {
  let generated = 0;
  let attempts = 0;
  let failed = 0;
  let stopped = false;
  try {
    if (!process.env.OPENAI_API_KEY) throw new Error("Explore requires the existing direct GPT Image 2 connection.");
    const candidates = await discoverCandidates();
    const known = new Set((await db.select({ postId: exploreStylesTable.postId }).from(exploreStylesTable))
      .map((s) => s.postId));
    const unseen = candidates.filter((c) => !known.has(c.post.id)).slice(0, 8);
    // Serial execution keeps paid generation bounded. The batch helper has no
    // retries here: one failed image still consumes a daily image attempt.
    await batchProcess(unseen, async (candidate) => {
      if (stopped || attempts >= DAILY_LIMIT) return;
      try {
        const sources = await promptSources(candidate);
        const adapted = await adaptPrompt(sources);
        if (!adapted) return;
        const id = randomUUID();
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
          score: candidate.score,
        }).onConflictDoNothing().returning({ id: exploreStylesTable.id });
        if (!inserted) return;
        attempts++;
        await db.update(exploreRunsTable).set({ imageAttempts: attempts }).where(eq(exploreRunsTable.day, day));
        try {
          const image = await generateImageBuffer(
            `${SAMPLE_LAYOUT}\n\nITINERARY:\n${SAMPLE_ITINERARY}\n\nART DIRECTION:\n${adapted.adaptedPrompt}\n\nFINAL CHECK: Draw a complete itinerary map, not the unrelated source subject. Geography and legibility override decoration.`,
            "1536x1024", "medium", { maxRetries: 0, timeout: 300000 },
          );
          if (!image.length) throw new Error("Image generation returned no image.");
          const objectPath = await storeSample(id, image);
          await db.update(exploreStylesTable).set({ objectPath, status: "ready" }).where(eq(exploreStylesTable.id, id));
          generated++;
          await db.update(exploreRunsTable).set({ generated }).where(eq(exploreRunsTable.day, day));
        } catch (error) {
          await db.update(exploreStylesTable).set({ status: "failed" }).where(eq(exploreStylesTable.id, id));
          throw error;
        }
      } catch (error) {
        failed++;
        logger.warn({ err: error, postId: candidate.post.id }, "Explore candidate failed");
        // Stop external calls after an access/rate-limit failure instead of
        // repeatedly hitting the same broken provider for later candidates.
        if (error instanceof XAccessError) {
          stopped = true;
          throw error;
        }
      }
    }, { concurrency: 1, retries: 0 });
    await db.update(exploreRunsTable).set({
      status: failed ? "partial" : "success",
      message: failed
        ? `Published ${generated} samples. Some candidates could not be processed; no failed images are shown.`
        : generated
          ? `Published ${generated} new travel-map samples.`
          : "No new usable published prompts found in today's searched posts. Existing samples are kept.",
      generated,
      finishedAt: new Date(),
    }).where(eq(exploreRunsTable.day, day));
  } catch (error) {
    logger.error({ err: error }, "Explore daily refresh failed");
    await db.update(exploreRunsTable).set({
      status: generated ? "partial" : "error",
      message: publicFailure(error),
      generated,
      finishedAt: new Date(),
    }).where(eq(exploreRunsTable.day, day));
  }
}

export async function refreshExplore(wait = false, retryDiscovery = false): Promise<"started" | "running" | "already-attempted"> {
  const day = utcDay();
  // A unique calendar-day row is also the cross-instance lock. Never repeat a
  // paid run after a restart or concurrent request.
  const [claim] = await db.insert(exploreRunsTable).values({ day })
    .onConflictDoNothing().returning();
  if (!claim) {
    const [existing] = await db.select().from(exploreRunsTable).where(eq(exploreRunsTable.day, day));
    if (existing?.status === "running") return "running";
    if (!retryDiscovery) return "already-attempted";
    // Admin can recover from an access failure without waiting a full day.
    // Only before ANY image attempts; bounded to 2 discovery retries/day and
    // a 60s cooldown. Atomic compare/update prevents concurrent retries.
    const [retry] = await db.update(exploreRunsTable).set({
      status: "running", message: null, finishedAt: null, startedAt: new Date(),
      discoveryRetries: sql`${exploreRunsTable.discoveryRetries} + 1`,
    }).where(and(
      eq(exploreRunsTable.day, day), eq(exploreRunsTable.status, "error"),
      eq(exploreRunsTable.imageAttempts, 0), lt(exploreRunsTable.discoveryRetries, 2),
      lt(exploreRunsTable.startedAt, new Date(Date.now() - 60000)),
    )).returning();
    if (!retry) return "already-attempted";
  }
  const work = processRun(day);
  if (wait) await work;
  else void work.catch((err) => logger.error({ err }, "Explore worker could not persist its result"));
  return "started";
}

export async function getExploreFeed() {
  const styles = await db.select().from(exploreStylesTable)
    .where(eq(exploreStylesTable.status, "ready"))
    .orderBy(desc(exploreStylesTable.discoveredAt), desc(exploreStylesTable.score)).limit(60);
  const [latest] = await db.select().from(exploreRunsTable).orderBy(desc(exploreRunsTable.day)).limit(1);
  const [successful] = await db.select().from(exploreRunsTable).where(or(
    eq(exploreRunsTable.status, "success"),
    and(eq(exploreRunsTable.status, "partial"), gt(exploreRunsTable.generated, 0)),
  ))
    .orderBy(desc(exploreRunsTable.day)).limit(1);
  const interrupted = latest?.status === "running" &&
    Date.now() - latest.startedAt.getTime() > 45 * 60 * 1000;
  return {
    styles: styles.map(({ objectPath: _objectPath, status: _status, postId: _postId, discoveredAt, ...style }) => ({
      ...style,
      imageUrl: `/api/explore/styles/${style.id}/image`,
      discoveredAt: discoveredAt.toISOString(),
    })),
    status: interrupted ? "error" : latest?.status || "idle",
    lastAttemptAt: latest?.startedAt.toISOString() || null,
    lastSuccessAt: successful?.finishedAt?.toISOString() || null,
    nextRefreshAt: nextRefreshDate().toISOString(),
    message: interrupted ? "The last refresh was interrupted. Existing samples are kept; the next daily run will try again." : latest?.message || null,
    dailyLimit: DAILY_LIMIT,
    rankingDescription: RANKING_DESCRIPTION,
  };
}

export function startExploreScheduler() {
  const tick = () => {
    void refreshExplore().catch((err) => logger.error({ err }, "Explore scheduler could not claim daily refresh"));
  };
  tick();
  const timer = setInterval(tick, 10 * 60 * 1000);
  timer.unref();
}
