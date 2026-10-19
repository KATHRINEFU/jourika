import { db, exploreObservationsTable, exploreStylesTable } from "@workspace/db";
import { desc, eq, gt } from "drizzle-orm";
import { logger } from "../logger";
import { discoverCandidates, lookupReviewCandidates, postText, XAccessError, type Candidate } from "./x-discovery";
import { reviewSourceVisual } from "./visual-review";
import { RESEARCH_LIMITS, reserveResearchCall, ResearchBudgetError } from "./research-budget";
import { rankStyleEvidence, styleKey, textFingerprint, type Observation } from "./trend-ranking";

export async function readObservations() {
  const rows = await db.select().from(exploreObservationsTable)
    .where(gt(exploreObservationsTable.observedAt, new Date(Date.now() - 7 * 86400_000)))
    .orderBy(desc(exploreObservationsTable.observedAt)).limit(1000);
  return rows.map((r) => r.evidence as Observation);
}

export async function storeObservation(observation: Observation) {
  await db.insert(exploreObservationsTable).values({
    postId: observation.postId, styleKey: styleKey(observation.visual), evidence: observation,
    observedAt: new Date(observation.lastObservedAt),
  }).onConflictDoUpdate({ target: exploreObservationsTable.postId, set: {
    evidence: observation, styleKey: styleKey(observation.visual), observedAt: new Date(observation.lastObservedAt),
  } });
}

// Round-robin creators: one prolific account must not take all visual review slots.
export function selectVisualCandidates(candidates: Candidate[]) {
  const recent = [...candidates].sort((a, b) => Date.parse(b.post.created_at ?? "") - Date.parse(a.post.created_at ?? ""));
  const popular = [...candidates].sort((a, b) => b.score - a.score);
  const chosen: Candidate[] = [], ids = new Set<string>(), authors = new Map<string, number>();
  for (let pass = 1; pass <= 2; pass++) {
    for (let i = 0; i < Math.max(recent.length, popular.length); i++) {
      for (const candidate of [recent[i], popular[i]]) {
        if (!candidate || ids.has(candidate.post.id) || !candidate.imageUrl ||
          !candidate.post.author_id || !candidate.post.created_at) continue;
        const count = authors.get(candidate.post.author_id) ?? 0;
        if (count >= pass) continue;
        chosen.push(candidate); ids.add(candidate.post.id);
        authors.set(candidate.post.author_id, count + 1);
        if (chosen.length >= RESEARCH_LIMITS.visuallyReviewedPosts) return chosen;
      }
    }
  }
  return chosen;
}

export async function collectStyleResearch(day: string, options?: {
  recoveryPostIds?: string[]; onSelected?: (ids: string[]) => Promise<void>;
}) {
  const candidates = options?.recoveryPostIds
    ? await lookupReviewCandidates(options.recoveryPostIds, () => reserveResearchCall(day, "x"))
    : await discoverCandidates(() => reserveResearchCall(day, "search"));
  const previous = await readObservations();
  const known = new Map(previous.map((o) => [o.postId, o]));
  const selected = selectVisualCandidates(candidates);
  await options?.onSelected?.(selected.map((candidate) => candidate.post.id));
  const refreshed: Observation[] = [];
  for (const candidate of selected) {
    try {
      const existing = known.get(candidate.post.id);
      let review = existing ? { visual: existing.visual, imageHash: existing.imageHash } : null;
      if (!review) {
        await reserveResearchCall(day, "analysis");
        review = await reviewSourceVisual(candidate);
      }
      if (!review) continue;
      const observation: Observation = {
        postId: candidate.post.id, authorId: candidate.post.author_id!, author: candidate.author,
        postedAt: candidate.post.created_at!, firstObservedAt: existing?.firstObservedAt ?? new Date().toISOString(),
        lastObservedAt: new Date().toISOString(), imageHash: review.imageHash,
        observedDays: [...new Set([...(existing?.observedDays ?? []), day])].slice(-7),
        textFingerprint: textFingerprint(postText(candidate.post)), engagement: candidate.score,
        followers: candidate.followers ?? 0, promptAvailable: existing?.promptAvailable ?? false,
        visual: review.visual,
      };
      await storeObservation(observation);
      refreshed.push(observation);
    } catch (error) {
      if (error instanceof ResearchBudgetError || error instanceof XAccessError) throw error;
      logger.warn({ err: error, postId: candidate.post.id }, "Explore source did not pass visual review");
    }
  }
  const merged = [...refreshed, ...previous.filter((o) => !refreshed.some((r) => r.postId === o.postId))];
  const ranked = rankStyleEvidence(merged);
  const published = await db.select().from(exploreStylesTable).where(eq(exploreStylesTable.status, "ready"))
    .orderBy(desc(exploreStylesTable.discoveredAt)).limit(60);
  const existingKeys = new Set(published.flatMap((s) => {
    const evidence = s.evidence as { styleKey?: string } | null;
    return evidence?.styleKey ? [evidence.styleKey] : [];
  }));
  const knownPosts = new Set(published.map((s) => s.postId));
  const usedHashes = new Set<string>();
  const eligible: { candidate: Candidate; observation: Observation; evidence: typeof ranked[number] }[] = [];
  for (const evidence of ranked) {
    if (existingKeys.has(evidence.styleKey)) continue;
    // Try at most two distinct authors per style to find a published prompt.
    const choices = refreshed.filter((o) => styleKey(o.visual) === evidence.styleKey)
      .sort((a, b) => b.engagement - a.engagement);
    const authors = new Set<string>();
    for (const observation of choices) {
      if (knownPosts.has(observation.postId) || usedHashes.has(observation.imageHash) || authors.has(observation.authorId)) continue;
      const candidate = candidates.find((c) => c.post.id === observation.postId);
      if (!candidate) continue;
      eligible.push({ candidate, observation, evidence });
      usedHashes.add(observation.imageHash); authors.add(observation.authorId);
      if (authors.size >= 2) break;
    }
  }
  return { eligible: eligible.slice(0, 8), published };
}
