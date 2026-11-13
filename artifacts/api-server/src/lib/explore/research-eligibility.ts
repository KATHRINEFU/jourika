import { styleKey, type Observation, type TrendEvidence } from "./trend-ranking";
import type { Candidate } from "./x-discovery";
import type { ExploreValidationDiagnostics } from "./validation-diagnostics";

type PublishedSource = { postId: string; evidence: unknown };

// Style-family grouping is evidence for ranking, not proof that two different
// artworks are duplicates. Keep exact-source deduplication and sampling limits.
export function selectEligibleStyleCandidates(ranked: TrendEvidence[], refreshed: Observation[],
  candidates: Candidate[], published: PublishedSource[], previous: Observation[],
  diagnostics?: ExploreValidationDiagnostics) {
  const knownPosts = new Set(published.map((source) => source.postId));
  const knownFamilies = new Set<string>();
  const usedHashes = new Set(previous.filter((o) => knownPosts.has(o.postId)).map((o) => o.imageHash));
  const publishedHashPrefixes = new Set<string>();
  for (const source of published) {
    const evidence = source.evidence as {
      styleKey?: string; sourceImageHash?: string; galleryPair?: { originalObjectPath?: string };
    } | null;
    if (evidence?.styleKey) knownFamilies.add(evidence.styleKey);
    if (evidence?.sourceImageHash) usedHashes.add(evidence.sourceImageHash);
    // Older pairs predate the full source hash in evidence. Their original
    // storage filename already contains the screened artwork hash prefix.
    const prefix = evidence?.galleryPair?.originalObjectPath?.match(/\/original-\d+-([a-f0-9]{12})\.(?:png|jpg|webp)$/)?.[1];
    if (prefix) publishedHashPrefixes.add(prefix);
  }
  const eligible: { candidate: Candidate; observation: Observation; evidence: TrendEvidence }[] = [];
  for (const evidence of ranked) {
    const choices = refreshed.filter((o) => styleKey(o.visual) === evidence.styleKey)
      .sort((a, b) => b.engagement - a.engagement);
    const authors = new Set<string>();
    for (const observation of choices) {
      if (knownPosts.has(observation.postId)) {
        diagnostics?.reject("eligibility", "post_already_published");
        continue;
      }
      if (usedHashes.has(observation.imageHash) || publishedHashPrefixes.has(observation.imageHash.slice(0, 12))) {
        diagnostics?.reject("eligibility", "duplicate_artwork");
        continue;
      }
      if (authors.has(observation.authorId)) {
        diagnostics?.reject("eligibility", "duplicate_author_for_style");
        continue;
      }
      const candidate = candidates.find((c) => c.post.id === observation.postId);
      if (!candidate) {
        diagnostics?.reject("eligibility", "candidate_missing_from_search_results");
        continue;
      }
      eligible.push({ candidate, observation, evidence });
      usedHashes.add(observation.imageHash); authors.add(observation.authorId);
      if (knownFamilies.has(evidence.styleKey)) diagnostics?.count("eligibility", "variant_of_published_style_family");
      if (authors.size >= 2) break;
    }
  }
  const selected = eligible.slice(0, 8);
  diagnostics?.count("eligibility", "candidates_eligible", selected.length);
  diagnostics?.reject("eligibility", "eligible_limit", Math.max(0, eligible.length - selected.length));
  return selected;
}
