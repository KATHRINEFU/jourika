import { z } from "zod/v4";
import { sql } from "drizzle-orm";
import {
  db, exploreStylesTable, exploreRunsTable, exploreObservationsTable, exploreManualRunsTable,
  exploreStyleSnapshotSchema, exploreRunSnapshotSchema,
  exploreObservationSnapshotSchema, exploreManualRunSnapshotSchema,
} from "@workspace/db";

const snapshotSchema = z.object({
  version: z.literal(1),
  generatedAt: z.string().nullable(),
  styles: z.array(exploreStyleSnapshotSchema),
  runs: z.array(exploreRunSnapshotSchema),
  observations: z.array(exploreObservationSnapshotSchema),
  manualRuns: z.array(exploreManualRunSnapshotSchema),
});

export async function exportExploreSnapshot() {
  const [styles, runs, observations, manualRuns] = await db.transaction(async (tx) => {
    await tx.execute(sql`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY`);
    return [
      await tx.select().from(exploreStylesTable),
      await tx.select().from(exploreRunsTable),
      await tx.select().from(exploreObservationsTable),
      await tx.select().from(exploreManualRunsTable),
    ] as const;
  });
  return { version: 1, generatedAt: new Date().toISOString(), styles, runs, observations, manualRuns };
}

// Data only, never schema changes or model calls. Publish owns schema syncing.
// Conflicting production records remain authoritative; counters only increase.
export async function restoreExploreSnapshot(input: unknown) {
  const seed = snapshotSchema.parse(input);
  const inserted = await db.transaction(async (tx) => {
    let count = 0;
    for (const row of seed.styles) {
      const result = await tx.insert(exploreStylesTable).values(row).onConflictDoNothing().returning({ id: exploreStylesTable.id });
      count += result.length;
    }
    for (const row of seed.observations) {
      await tx.insert(exploreObservationsTable).values(row).onConflictDoNothing();
    }
    for (const row of seed.runs) {
      await tx.insert(exploreRunsTable).values(row).onConflictDoUpdate({
        target: exploreRunsTable.day, set: {
          imageAttempts: sql`greatest(${exploreRunsTable.imageAttempts}, excluded.image_attempts)`,
          discoveryRetries: sql`greatest(${exploreRunsTable.discoveryRetries}, excluded.discovery_retries)`,
          xRequests: sql`greatest(${exploreRunsTable.xRequests}, excluded.x_requests)`,
          searchRequests: sql`greatest(${exploreRunsTable.searchRequests}, excluded.search_requests)`,
          analysisRequests: sql`greatest(${exploreRunsTable.analysisRequests}, excluded.analysis_requests)`,
        },
      });
    }
    for (const row of seed.manualRuns) {
      await tx.insert(exploreManualRunsTable).values(row).onConflictDoUpdate({
        target: exploreManualRunsTable.day, set: {
          imageAttempts: sql`greatest(${exploreManualRunsTable.imageAttempts}, excluded.image_attempts)`,
          recoveryAttempts: sql`greatest(${exploreManualRunsTable.recoveryAttempts}, excluded.recovery_attempts)`,
        },
      });
    }
    return count;
  });
  return { insertedStyles: inserted, bundledStyles: seed.styles.length, observations: seed.observations.length };
}
