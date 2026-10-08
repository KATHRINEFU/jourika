import { pool } from "@workspace/db";
import { seedCuratedGallery } from "./lib/explore/seed-curated";
import { logger } from "./lib/logger";

try {
  await seedCuratedGallery();
  logger.info("Curated Explore gallery setup complete");
} catch (err) {
  logger.error({ err }, "Curated Explore gallery setup failed");
  process.exitCode = 1;
} finally {
  await pool.end();
}
