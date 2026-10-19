import { db, exploreRunsTable } from "@workspace/db";
import { and, eq, lt, sql } from "drizzle-orm";

export const RESEARCH_LIMITS = {
  searchRequests: 2,
  returnedSearchPosts: 100,
  visuallyReviewedPosts: 16,
  totalXRequests: 12,
  analysisCalls: 28,
  imageAttempts: 3,
} as const;

export class ResearchBudgetError extends Error {
  constructor() {
    super("Today's research budget is exhausted. Existing samples are kept.");
    this.name = "ResearchBudgetError";
  }
}

// Slots include failures and are shared across workers and administrative retries.
export async function reserveResearchCall(day: string, kind: "x" | "analysis" | "search") {
  if (kind === "search") {
    const [claimed] = await db.update(exploreRunsTable).set({
      xRequests: sql`${exploreRunsTable.xRequests} + 1`,
      searchRequests: sql`${exploreRunsTable.searchRequests} + 1`,
    }).where(and(eq(exploreRunsTable.day, day),
      lt(exploreRunsTable.xRequests, RESEARCH_LIMITS.totalXRequests),
      lt(exploreRunsTable.searchRequests, RESEARCH_LIMITS.searchRequests),
    )).returning({ day: exploreRunsTable.day });
    if (!claimed) throw new ResearchBudgetError();
    return;
  }
  const column = kind === "x" ? exploreRunsTable.xRequests : exploreRunsTable.analysisRequests;
  const field = kind === "x" ? "xRequests" : "analysisRequests";
  const limit = kind === "x" ? RESEARCH_LIMITS.totalXRequests : RESEARCH_LIMITS.analysisCalls;
  const [claimed] = await db.update(exploreRunsTable)
    .set({ [field]: sql`${column} + 1` })
    .where(and(eq(exploreRunsTable.day, day), lt(column, limit)))
    .returning({ day: exploreRunsTable.day });
  if (!claimed) throw new ResearchBudgetError();
}
