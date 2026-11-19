import { ReplitConnectors } from "@replit/connectors-sdk";
import type { ExploreValidationDiagnostics } from "./validation-diagnostics";

export interface XPost {
  id: string;
  text: string;
  author_id?: string;
  conversation_id?: string;
  created_at?: string;
  attachments?: { media_keys?: string[] };
  note_tweet?: { text?: string };
  public_metrics?: { like_count?: number; retweet_count?: number; quote_count?: number; bookmark_count?: number };
}
interface XResponse {
  data?: XPost[];
  includes?: {
    users?: { id: string; username: string; public_metrics?: { followers_count?: number } }[];
    media?: { media_key: string; type: string; url?: string }[];
  };
  errors?: unknown[];
}
export interface Candidate {
  post: XPost;
  author: string;
  score: number;
  followers?: number;
  imageUrl?: string;
}

// At most 100 search results plus 10 author replies for each of 8 candidates.
// This is a sampled recent-search ranking, not an X-wide trends leaderboard.
export const SEARCH_QUERY = '("gpt-image-2" OR "gpt image 2" OR "gptimage2") (prompt OR style) -is:retweet';
export const DISCOVERY_QUERIES = [
  '(watercolor OR pixelart OR "paper cut" OR diorama OR woodblock OR collage OR "line art" OR architectural OR pastel OR sketchbook OR "travel poster" OR "水彩" OR "像素") (prompt OR style OR workflow OR illustration OR "提示词") has:images -is:retweet',
  '("gpt-image-2" OR "gpt image 2" OR "gpt image 2.6" OR Midjourney OR "Stable Diffusion" OR Flux OR "AI art") (prompt OR style OR workflow OR "提示词") has:images -is:retweet',
];

export class XAccessError extends Error {
  constructor(public readonly status: number, public readonly reason?: string) {
    super(`X request failed (${status})`);
    this.name = "XAccessError";
  }
}

export class XConnectionError extends Error {
  constructor(public readonly reason: "identity" | "timeout" | "unavailable", cause: unknown) {
    super(`X connection failed (${reason})`, { cause });
    this.name = "XConnectionError";
  }
}

export async function xRequest(path: string, beforeRequest?: () => Promise<void>): Promise<XResponse> {
  await beforeRequest?.();
  if (!path.startsWith("/2/") || path.includes("\\")) throw new Error("Invalid X API path");
  const signal = AbortSignal.timeout(30_000);
  try {
    // A direct server-side connection avoids the deployment identity mint
    // required by legacy Replit connectors. Never expose this key to clients,
    // and never retry through another connection after a provider rejection.
    const response = process.env.X_BEARER_TOKEN
      ? await fetch(`https://api.x.com${path}`, {
        method: "GET", signal,
        headers: { Authorization: `Bearer ${process.env.X_BEARER_TOKEN}` },
      })
      : await new ReplitConnectors().proxy("x", path, { method: "GET", signal });
    if (!response.ok) {
      const problem = await response.json().catch(() => null) as { reason?: string } | null;
      throw new XAccessError(response.status, problem?.reason);
    }
    return await response.json() as XResponse;
  } catch (error) {
    if (error instanceof XAccessError) throw error;
    const message = error && typeof error === "object" && "message" in error ? String(error.message) : "";
    const reason = signal.aborted ? "timeout"
      : /audience-scoped deployment identity|Replit identity token not found/.test(message) ? "identity"
      : "unavailable";
    throw new XConnectionError(reason, error);
  }
}

export function postText(post: XPost): string {
  return post.note_tweet?.text || post.text;
}

export function xStatusIdFromUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("Enter a valid X post URL.");
  }
  const allowedHosts = new Set(["x.com", "www.x.com", "twitter.com", "www.twitter.com"]);
  if (url.protocol !== "https:" || !allowedHosts.has(url.hostname) ||
      url.username || url.password || (url.port && url.port !== "443")) {
    throw new Error("Use an https://x.com or https://twitter.com post URL.");
  }
  const match = /^\/[A-Za-z0-9_]{1,15}\/status\/(\d+)(?:\/.*)?\/?$/.exec(url.pathname);
  if (!match) throw new Error("The URL must point to an X post.");
  return match[1];
}

export function engagementScore(post: XPost): number {
  const metrics = post.public_metrics;
  return (metrics?.like_count || 0) + 3 * (metrics?.retweet_count || 0) +
    2 * (metrics?.quote_count || 0) + 2 * (metrics?.bookmark_count || 0);
}

function imageCandidates(result: XResponse, diagnostics?: ExploreValidationDiagnostics): Candidate[] {
  const users = new Map(result.includes?.users?.map((u) => [u.id, u]) || []);
  const media = new Map(result.includes?.media?.map((m) => [m.media_key, m]) || []);
  const posts = result.data ?? [];
  diagnostics?.count("discovery", "posts_received", posts.length);
  return posts.flatMap((post) => {
    const user = users.get(post.author_id || "");
    const photo = post.attachments?.media_keys?.map((key) => media.get(key))
      .find((m) => m?.type === "photo" && m.url);
    const text = postText(post);
    if (!user) {
      diagnostics?.reject("discovery", "missing_author");
      return [];
    }
    if (!photo?.url) {
      diagnostics?.reject("discovery", "missing_photo");
      return [];
    }
    if (text.length < 40) {
      diagnostics?.reject("discovery", "text_under_40_characters");
      return [];
    }
    diagnostics?.count("discovery", "candidates_with_photo");
    return [{
      post, author: user.username, score: engagementScore(post),
      followers: user.public_metrics?.followers_count ?? 0, imageUrl: photo.url,
    }];
  });
}

export async function lookupReviewCandidates(
  ids: string[],
  beforeRequest: () => Promise<void>,
  diagnostics?: ExploreValidationDiagnostics,
) {
  if (!ids.length || ids.length > 4 || ids.some((id) => !/^\d{1,30}$/.test(id))) {
    throw new Error("Format recovery accepts at most four previously reviewed post IDs.");
  }
  const params = new URLSearchParams({
    ids: ids.join(","), "tweet.fields": "author_id,conversation_id,created_at,public_metrics,note_tweet,attachments",
    expansions: "author_id,attachments.media_keys", "user.fields": "username,public_metrics", "media.fields": "url,type",
  });
  return imageCandidates(await xRequest(`/2/tweets?${params}`, beforeRequest), diagnostics);
}

export async function discoverCandidates(
  beforeRequest?: () => Promise<void>,
  diagnostics?: ExploreValidationDiagnostics,
): Promise<Candidate[]> {
  const candidates = new Map<string, Candidate>();
  for (const [index, query] of DISCOVERY_QUERIES.entries()) {
    const params = new URLSearchParams({
      query, max_results: "50", sort_order: index === 0 ? "recency" : "relevancy",
      "tweet.fields": "author_id,conversation_id,created_at,public_metrics,note_tweet,attachments",
      expansions: "author_id,attachments.media_keys",
      "user.fields": "username,public_metrics", "media.fields": "url,type",
    });
    let result: XResponse;
    try {
      result = await xRequest(`/2/tweets/search/recent?${params}`, beforeRequest);
    } catch (error) {
      // A recovery run may have just one search slot remaining. Its usable
      // sample can still be reviewed; never swallow actual provider failures.
      if (index > 0 && candidates.size > 0 && (error as Error)?.name === "ResearchBudgetError") break;
      throw error;
    }
    if (result.errors?.length && !result.data?.length) {
      throw new Error("X search returned errors without usable results.");
    }
    for (const candidate of imageCandidates({ ...result, data: (result.data ?? []).slice(0, 50) }, diagnostics)) {
      if (candidates.has(candidate.post.id)) {
        diagnostics?.reject("discovery", "duplicate_search_result");
        continue;
      }
      candidates.set(candidate.post.id, candidate);
    }
  }
  return [...candidates.values()];
}

export async function promptSources(
  candidate: Candidate,
  beforeRequest?: () => Promise<void>,
  diagnostics?: ExploreValidationDiagnostics,
): Promise<{ id: string; text: string }[]> {
  const sources = [{ id: candidate.post.id, text: postText(candidate.post) }];
  // Prompts are often posted as an author's reply. Never pull other users'
  // guesses into the creator's prompt or fetch arbitrary links supplied by X.
  const params = new URLSearchParams({
    query: `conversation_id:${candidate.post.conversation_id || candidate.post.id} from:${candidate.author} -is:retweet`,
    max_results: "10",
    "tweet.fields": "author_id,note_tweet",
  });
  const result = await xRequest(`/2/tweets/search/recent?${params}`, beforeRequest);
  for (const post of result.data || []) {
    if (post.author_id === candidate.post.author_id && post.id !== candidate.post.id) {
      sources.push({ id: post.id, text: postText(post) });
    } else if (post.author_id !== candidate.post.author_id) {
      diagnostics?.reject("prompt", "reply_by_different_author");
    }
  }
  diagnostics?.count("prompt", "source_posts", sources.length);
  return sources;
}

export function publicFailure(error: unknown): string {
  if (error instanceof XConnectionError) {
    if (error.reason === "identity")
      return "The production X connector could not authenticate with Replit. Configure a direct X API connection or restore the deployment connector identity. Existing samples are kept.";
    if (error.reason === "timeout")
      return "The X request timed out. Existing samples are kept; an admin can retry discovery if no image was attempted.";
    return "The X connection is temporarily unavailable. Existing samples are kept.";
  }
  if (error instanceof XAccessError) {
    if (error.reason === "client-not-enrolled")
      return "X denied the App's API enrollment/access. Check the App's connected Project, API access and saved connection; token regeneration alone may not fix it.";
    if (error.status === 401 || error.status === 403)
      return "X API access was denied. Update the connected X token or its search permissions.";
    if (error.status === 402)
      return "X API credits are exhausted. Add credits in the X developer account.";
    if (error.status === 429)
      return "X API usage or rate limit reached. Existing samples are kept; the next daily refresh will try again.";
    return `X is temporarily unavailable (HTTP ${error.status}). Existing samples are kept.`;
  }
  return "The refresh could not finish. The admin can check server logs; existing samples are kept.";
}
