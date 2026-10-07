import { pool } from "@workspace/db";
import { getExploreFeed, refreshExplore } from "./lib/explore/refresh";
import { logger } from "./lib/logger";

// Standalone entry for an always-on/scheduled environment. Build the API first.
// Uses the same daily database claim as the web server, so concurrent workers
// cannot run another paid batch.
try {
  const result = await refreshExplore(true);
  const feed = await getExploreFeed();
  logger.info({ result, status: feed.status, samples: feed.styles.length }, "Explore daily job finished");
  if (result === "started" && feed.status === "error") process.exitCode = 1;
} catch (err) {
  logger.error({ err }, "Explore daily job failed");
  process.exitCode = 1;
} finally {
  await pool.end();
}
