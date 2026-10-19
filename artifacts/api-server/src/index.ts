import app from "./app";
import { logger } from "./lib/logger";
import { startExploreScheduler } from "./lib/explore/refresh";
import { registerExistingCuratedSamples } from "./lib/explore/seed-curated";
import { readFile } from "node:fs/promises";
import { restoreExploreSnapshot } from "./lib/explore/seed-snapshot";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

// Restore bundled discovery data before any scheduler can claim a paid run.
// No tables are created here: Publish applies the schema diff separately.
await restoreExploreSnapshot(JSON.parse(await readFile(new URL("./explore-seed.json", import.meta.url), "utf8")));

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
  startExploreScheduler();
  void registerExistingCuratedSamples().catch((err) =>
    logger.error({ err }, "Could not register existing curated gallery samples"));
});
