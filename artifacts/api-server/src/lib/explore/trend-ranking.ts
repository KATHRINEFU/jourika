import type { ExploreValidationDiagnostics } from "./validation-diagnostics";

export type VisualStyle = {
  title: string;
  description: string;
  technique: string;
  composition: string;
  palette: string;
};
export type Observation = {
  postId: string;
  authorId: string;
  author: string;
  postedAt: string;
  firstObservedAt: string;
  lastObservedAt: string;
  observedDays?: string[];
  imageHash: string;
  textFingerprint: string;
  engagement: number;
  followers: number;
  promptAvailable: boolean;
  visual: VisualStyle;
};
export type TrendEvidence = {
  styleKey: string;
  title: string;
  description: string;
  label: "candidate" | "emerging" | "popular-post" | "trending";
  reason: string;
  independentAuthors: number;
  postCount: number;
  windowStart: string;
  windowEnd: string;
  historyReady: boolean;
  growthPercent: number | null;
  score: number;
  promptAvailable: boolean;
  qualityChecked: boolean;
  sources: { url: string; author: string; postedAt: string }[];
};

export const styleKey = (visual: VisualStyle) =>
  `${visual.technique}:${visual.composition}:${visual.palette}`;

export function textFingerprint(text: string) {
  return text.toLowerCase().replace(/https?:\/\/\S+/g, "").replace(/@\w+/g, "")
    .replace(/[^\p{L}\p{N}]/gu, "").slice(0, 500);
}

const HOUR = 3_600_000;

export function rankStyleEvidence(
  observations: Observation[],
  now = new Date(),
  diagnostics?: ExploreValidationDiagnostics,
): TrendEvidence[] {
  const clock = now.getTime();
  const valid = observations.filter((o) => {
    const age = clock - Date.parse(o.postedAt);
    if (!Number.isFinite(age) || age < 0) {
      diagnostics?.reject("ranking", "invalid_or_future_post_date");
      return false;
    }
    if (age > 7 * 24 * HOUR) {
      diagnostics?.reject("ranking", "post_older_than_7_days");
      return false;
    }
    const observedAt = Date.parse(o.lastObservedAt);
    if (!Number.isFinite(observedAt) || observedAt < clock - 7 * 24 * HOUR) {
      diagnostics?.reject("ranking", "observation_older_than_7_days");
      return false;
    }
    diagnostics?.count("ranking", "observations_within_7_days");
    return true;
  });
  // Require actual collection on multiple days, not dates inferred from old posts.
  const groups = new Map<string, Observation[]>();
  for (const item of valid) {
    const key = styleKey(item.visual);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.entries()].flatMap(([key, raw]) => {
    const days = new Set(raw.flatMap((o) => o.observedDays ?? [o.firstObservedAt.slice(0, 10)]));
    const historyReady = days.size >= 3 && raw.some((o) =>
      Date.parse(o.firstObservedAt) <= clock - 96 * HOUR);
    // Identical artwork and copied captions do not create evidence of adoption.
    const hashes = new Set<string>(), captions = new Set<string>(), posts = new Set<string>();
    const unique = raw.filter((o) => {
      if (posts.has(o.postId)) {
        diagnostics?.reject("ranking", "duplicate_post");
        return false;
      }
      if (hashes.has(o.imageHash)) {
        diagnostics?.reject("ranking", "duplicate_artwork");
        return false;
      }
      if (o.textFingerprint.length >= 40 && captions.has(o.textFingerprint)) {
        diagnostics?.reject("ranking", "duplicate_caption");
        return false;
      }
      posts.add(o.postId); hashes.add(o.imageHash); captions.add(o.textFingerprint);
      return true;
    });
    const recent = unique.filter((o) => Date.parse(o.postedAt) >= clock - 72 * HOUR);
    if (!recent.length) {
      diagnostics?.reject("ranking", "no_post_within_72_hours");
      return [];
    }
    const authors = new Set(recent.map((o) => o.authorId)).size;
    const current = new Set(unique.filter((o) => Date.parse(o.postedAt) >= clock - 48 * HOUR).map((o) => o.authorId)).size;
    const previous = new Set(unique.filter((o) => {
      const age = clock - Date.parse(o.postedAt);
      return age > 48 * HOUR && age <= 96 * HOUR;
    }).map((o) => o.authorId)).size;
    // A zero baseline is not a measurable percentage increase.
    const growth = historyReady && previous > 0 ? Math.round((current - previous) / previous * 100) : null;
    const label: TrendEvidence["label"] = authors >= 3 && growth !== null && growth > 0
      ? "trending" : authors >= 2 ? "emerging"
      : recent.some((o) => o.engagement >= 50) ? "popular-post" : "candidate";
    const bestByAuthor = new Map<string, number>();
    for (const o of recent) {
      const adjusted = Math.min(1, Math.log1p(o.engagement) / Math.max(4, Math.log1p(o.followers)));
      bestByAuthor.set(o.authorId, Math.max(bestByAuthor.get(o.authorId) ?? 0, adjusted));
    }
    const interaction = [...bestByAuthor.values()].reduce((a, b) => a + b, 0) / authors;
    const freshness = Math.max(...recent.map((o) => 1 - (clock - Date.parse(o.postedAt)) / (72 * HOUR)));
    const score = Math.round(40 * Math.min(authors / 5, 1) +
      30 * (growth === null ? 0 : Math.min(Math.max(growth, 0) / 100, 1)) + 20 * interaction + 10 * freshness);
    const representative = recent[0];
    return [{
      styleKey: key, title: representative.visual.title, description: representative.visual.description,
      label, independentAuthors: authors, postCount: recent.length, historyReady,
      growthPercent: growth, score, promptAvailable: recent.some((o) => o.promptAvailable),
      qualityChecked: false,
      reason: `${authors} distinct sampled creator${authors === 1 ? "" : "s"} in 72h. ${
        !historyReady ? "Not enough collection history to measure growth."
        : growth === null ? "No non-zero comparison baseline."
        : `48h creator growth: ${growth}%.`
      } ${label === "popular-post" ? "A popular post, not evidence of a widespread style." : ""}`.trim(),
      windowStart: new Date(clock - 72 * HOUR).toISOString(), windowEnd: now.toISOString(),
      sources: recent.slice(0, 8).map((o) => ({
        url: `https://x.com/${o.author}/status/${o.postId}`, author: o.author, postedAt: o.postedAt,
      })),
    }];
  }).sort((a, b) => b.score - a.score || a.styleKey.localeCompare(b.styleKey));
}
