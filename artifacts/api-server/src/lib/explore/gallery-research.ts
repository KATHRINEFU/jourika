import { readFile, writeFile } from "node:fs/promises";
import { db, exploreStylesTable } from "@workspace/db";
import { adaptPrompt } from "./adapt-prompt";
import { reviewSourceVisual, readPublicPhoto } from "./visual-review";
import { readObservations, storeObservation } from "./research";
import { rankStyleEvidence, styleKey, textFingerprint, type TrendEvidence } from "./trend-ranking";
import { engagementScore, postText, promptSources, type Candidate } from "./x-discovery";
import { getSampleFile, sampleObjectPath } from "./sample-storage";
import { logger } from "../logger";
import type { GalleryDraft } from "../../explore-gallery-job";

const directory = "generated-artifacts/explore-pairs";
export const FRESH_MANIFEST = `${directory}/fresh-round-manifest.json`;

// An explicit manual round, never called by the server or the daily scheduler.
// Once frozen, the manifest cannot be enlarged by rerunning preparation.
export async function prepareFreshGalleryRound(): Promise<GalleryDraft[]> {
  try {
    return JSON.parse(await readFile(FRESH_MANIFEST, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  const search = JSON.parse(await readFile(`${directory}/fresh-round-search.json`, "utf8"));
  const selectedAt = new Date(search.searchedAt).toISOString();
  if (Date.now() - Date.parse(selectedAt) > 24 * 3600_000) throw new Error("A fresh X search is required");
  const previous = await readObservations();
  const published = await db.select().from(exploreStylesTable);
  const knownPosts = new Set(published.flatMap((row) => [
    row.postId, row.postId.startsWith("gallery-preview:") ? row.postId.slice("gallery-preview:".length) : row.postId,
  ]));
  const candidates = new Map<string, Candidate>();
  for (const { result } of search.searches) {
    const users = new Map<string, any>((result.includes?.users ?? []).map((u: any) => [u.id, u]));
    const media = new Map<string, any>((result.includes?.media ?? []).map((m: any) => [m.media_key, m]));
    for (const post of result.data ?? []) {
      const user = users.get(post.author_id);
      const photo = post.attachments?.media_keys?.map((key: string) => media.get(key))
        .find((m: any) => m?.type === "photo" && m.url);
      const text = postText(post);
      // Reference-dependent edits, unsafe subjects, videos and missing prompts
      // cannot become faithful standalone itinerary samples.
      if (!user || !photo || knownPosts.has(post.id) || !/prompt|提示词/i.test(text) ||
          text.length < 300 || /uploaded|reference photo|reference image|attached model|model provided|上传|same character|2boys|2girls|NSFW|GitHub|视频|animation|teenage|young girl/i.test(text)) continue;
      candidates.set(post.id, { post, author: user.username, imageUrl: photo.url,
        score: engagementScore(post), followers: user.public_metrics?.followers_count ?? 0 });
    }
  }
  const authors = new Map<string, number>();
  const selected = [...candidates.values()].sort((a, b) => b.score - a.score).filter((candidate) => {
    const count = authors.get(candidate.author) ?? 0;
    if (count >= 3) return false;
    authors.set(candidate.author, count + 1);
    return true;
  }).slice(0, 28);
  logger.info({ searchedPosts: candidates.size, selected: selected.length }, "Fresh gallery prompt screening started");
  const drafts: GalleryDraft[] = [];
  const observations = [...previous];
  for (let offset = 0; offset < selected.length; offset += 3) {
    await Promise.all(selected.slice(offset, offset + 3).map(async (candidate) => {
      const postId = candidate.post.id;
      const cache = `${directory}/fresh-draft-${postId}.json`;
      try {
        try {
          const cached = JSON.parse(await readFile(cache, "utf8"));
          if (cached) drafts.push(cached);
          return;
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        }
        const reviewed = await reviewSourceVisual(candidate);
        if (!reviewed) {
          await writeFile(cache, "null\n");
          return;
        }
        const observation = {
          postId, authorId: candidate.post.author_id!, author: candidate.author,
          postedAt: candidate.post.created_at!, firstObservedAt: selectedAt, lastObservedAt: selectedAt,
          observedDays: [selectedAt.slice(0, 10)], imageHash: reviewed.imageHash,
          textFingerprint: textFingerprint(postText(candidate.post)), engagement: candidate.score,
          followers: candidate.followers ?? 0, promptAvailable: false, visual: reviewed.visual,
        };
        const old = previous.find((o) => o.postId === postId);
        if (old) {
          observation.firstObservedAt = old.firstObservedAt;
          observation.observedDays = [...new Set([...(old.observedDays ?? []), selectedAt.slice(0, 10)])];
        }
        const text = postText(candidate.post);
        const sources = /prompt\s*[:：]|prompt\s*[👇⤵️]|```/i.test(text)
          ? [{ id: postId, text }] : await promptSources(candidate);
        const adapted = await adaptPrompt(sources, reviewed.visual, undefined, undefined, undefined,
          { sourceReferenceAvailable: true });
        observation.promptAvailable = !!adapted;
        await storeObservation(observation);
        observations.push(observation);
        if (!adapted) {
          await writeFile(cache, "null\n");
          logger.info({ postId }, "Fresh source rejected before any image attempt");
          return;
        }
        const photo = await readPublicPhoto(candidate.imageUrl!);
        const extension = photo.mime === "image/png" ? "png" : photo.mime === "image/webp" ? "webp" : "jpg";
        const originalPath = sampleObjectPath(`original-${postId}-${photo.hash.slice(0, 12)}`).replace(/\.png$/, `.${extension}`);
        await getSampleFile(originalPath).save(photo.bytes, {
          resumable: false, metadata: { contentType: photo.mime, cacheControl: "public, max-age=86400" },
        });
        const evidence = rankStyleEvidence([observation], new Date(selectedAt))[0] ?? {
          styleKey: styleKey(reviewed.visual), title: reviewed.visual.title, description: reviewed.visual.description,
          label: candidate.score >= 50 ? "popular-post" : "candidate",
          reason: "Popular eligible post in this sampled seven-day X search; not proof of an X-wide trend or measured growth.",
          independentAuthors: 1, postCount: 1, windowStart: new Date(Date.parse(selectedAt) - 7 * 86400_000).toISOString(),
          windowEnd: selectedAt, historyReady: false, growthPercent: null, score: 0, promptAvailable: true,
          qualityChecked: false, sources: [{ url: `https://x.com/${candidate.author}/status/${postId}`,
            author: candidate.author, postedAt: candidate.post.created_at! }],
        } satisfies TrendEvidence;
        const draft: GalleryDraft = { postId, candidate, adapted, originalPath, sourceHash: photo.hash,
          originalPhotoUrl: candidate.imageUrl!, size: "1536x1152", evidence, selectedAt };
        await writeFile(cache, JSON.stringify(draft, null, 2));
        drafts.push(draft);
        logger.info({ postId, title: adapted.title, engagement: candidate.score }, "Fresh source adaptation prepared");
      } catch (error) {
        logger.warn({ err: error, postId }, "Fresh source screening failed; no image generated");
      }
    }));
  }
  const ranked = rankStyleEvidence(observations, new Date(selectedAt));
  const keys = new Set<string>();
  const final = drafts.map((draft) => {
    const combined = ranked.find((e) => e.styleKey === draft.evidence?.styleKey);
    return combined ? { ...draft, evidence: { ...combined, promptAvailable: true } } : draft;
  }).sort((a, b) => {
    const tier = (d: GalleryDraft) => ({ trending: 3, emerging: 2, "popular-post": 1, candidate: 0 })[d.evidence!.label];
    return tier(b) - tier(a) || b.candidate.score - a.candidate.score;
  }).filter((draft) => {
    const key = draft.evidence!.styleKey;
    if (keys.has(key)) return false;
    keys.add(key);
    return true;
  }).slice(0, 8);
  if (!final.length) throw new Error("No suitable source-backed styles found");
  await writeFile(FRESH_MANIFEST, JSON.stringify(final, null, 2));
  logger.info({ usable: drafts.length, selected: final.length }, "Fresh gallery manifest frozen; no map images generated");
  return final;
}
