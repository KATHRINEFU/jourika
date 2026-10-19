import { writeFile } from "node:fs/promises";
import { pool } from "@workspace/db";
import { runOneTimeExploreTest } from "./lib/explore/refresh";
import { exportExploreSnapshot, restoreExploreSnapshot } from "./lib/explore/seed-snapshot";

try {
  if (process.argv[2] !== "--one-extra-image") {
    throw new Error("Explicit --one-extra-image authorization is required. Maximum one image attempt, no retries.");
  }
  const recovery = process.argv.find((arg) => arg.startsWith("--recover-posts="))?.split("=")[1]?.split(",");
  const result = await runOneTimeExploreTest(recovery);
  const snapshot = await exportExploreSnapshot();
  await writeFile(new URL("../data/explore-seed.json", import.meta.url), JSON.stringify(snapshot, null, 2) + "\n");
  // Verify the saved snapshot can be restored without changing existing data.
  const first = await restoreExploreSnapshot(snapshot);
  const second = await restoreExploreSnapshot(snapshot);
  if (first.insertedStyles !== 0 || second.insertedStyles !== 0) {
    throw new Error("Snapshot round-trip unexpectedly inserted an existing style.");
  }
  console.log(JSON.stringify({ test: result, saved: {
    styles: snapshot.styles.length, observations: snapshot.observations.length,
    dailyRuns: snapshot.runs.length, manualRuns: snapshot.manualRuns.length,
    path: "data/explore-seed.json", idempotentRestoreVerified: true,
  } }));
} catch (error) {
  console.error(error instanceof Error ? error.message : "Manual test failed");
  process.exitCode = 1;
} finally {
  await pool.end();
}
