import { ReplitConnectors } from "@replit/connectors-sdk";

export interface XPost {
  id: string;
  text: string;
  author_id?: string;
  conversation_id?: string;
  created_at?: string;
  note_tweet?: { text?: string };
  public_metrics?: { like_count?: number; retweet_count?: number; quote_count?: number; bookmark_count?: number };
}
interface XResponse {
  data?: XPost[];
  includes?: { users?: { id: string; username: string }[] };
  errors?: unknown[];
}
export interface Candidate {
  post: XPost;
  author: string;
  score: number;
}

// At most 100 search results plus 10 author replies for each of 8 candidates.
// This is a sampled recent-search ranking, not an X-wide trends leaderboard.
export const SEARCH_QUERY = '("gpt-image-2" OR "gpt image 2" OR "gptimage2") (prompt OR style) -is:retweet';

export class XAccessError extends Error {
  constructor(public readonly status: number, public readonly reason?: string) {
    super(`X request failed (${status})`);
    this.name = "XAccessError";
  }
}

export async function xRequest(path: string): Promise<XResponse> {
  const connectors = new ReplitConnectors();
  const response = await connectors.proxy("x", path, { method: "GET" });
  if (!response.ok) {
    const problem = await response.json().catch(() => null) as { reason?: string } | null;
    throw new XAccessError(response.status, problem?.reason);
  }
  return await response.json() as XResponse;
}

export function postText(post: XPost): string {
  return post.note_tweet?.text || post.text;
}

export function engagementScore(post: XPost): number {
  const metrics = post.public_metrics;
  return (metrics?.like_count || 0) + 3 * (metrics?.retweet_count || 0) +
    2 * (metrics?.quote_count || 0) + 2 * (metrics?.bookmark_count || 0);
}

export async function discoverCandidates(): Promise<Candidate[]> {
  const params = new URLSearchParams({
    query: SEARCH_QUERY,
    max_results: "100",
    sort_order: "relevancy",
    "tweet.fields": "author_id,conversation_id,created_at,public_metrics,note_tweet",
    expansions: "author_id",
    "user.fields": "username",
  });
  const result = await xRequest(`/2/tweets/search/recent?${params}`);
  if (result.errors?.length && !result.data?.length) {
    throw new Error("X search returned errors without usable results.");
  }
  const users = new Map(result.includes?.users?.map((u) => [u.id, u.username]) || []);
  return (result.data || [])
    .map((post) => ({ post, author: users.get(post.author_id || "") || "", score: engagementScore(post) }))
    .filter((item) => item.author && postText(item.post).length >= 40)
    .sort((a, b) => b.score - a.score || a.post.id.localeCompare(b.post.id));
}

export async function promptSources(candidate: Candidate): Promise<{ id: string; text: string }[]> {
  const sources = [{ id: candidate.post.id, text: postText(candidate.post) }];
  // Prompts are often posted as an author's reply. Never pull other users'
  // guesses into the creator's prompt or fetch arbitrary links supplied by X.
  const params = new URLSearchParams({
    query: `conversation_id:${candidate.post.conversation_id || candidate.post.id} from:${candidate.author} -is:retweet`,
    max_results: "10",
    "tweet.fields": "author_id,note_tweet",
  });
  const result = await xRequest(`/2/tweets/search/recent?${params}`);
  for (const post of result.data || []) {
    if (post.author_id === candidate.post.author_id && post.id !== candidate.post.id) {
      sources.push({ id: post.id, text: postText(post) });
    }
  }
  return sources;
}

export function publicFailure(error: unknown): string {
  if (error instanceof XAccessError) {
    if (error.reason === "client-not-enrolled")
      return "X requires a developer App attached to an X Project. Update the connected token using that App, then retry from the admin page.";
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
