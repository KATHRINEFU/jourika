import { readFile, writeFile } from "node:fs/promises";
import { pool } from "@workspace/db";
import { recoverSavedGalleryPair } from "./lib/explore/recover-gallery-pair";
import { exportExploreSnapshot, restoreExploreSnapshot } from "./lib/explore/seed-snapshot";
import { logger } from "./lib/logger";

try {
  const styleId = process.argv.find((arg) => arg.startsWith("--style-id="))?.slice("--style-id=".length);
  if (!process.argv.includes("--review-saved-map-once") || !styleId || !/^[a-f0-9-]{36}$/.test(styleId)) {
    throw new Error("Provide --review-saved-map-once and --style-id=<saved-map-uuid>. No image generation.");
  }
  const result = await recoverSavedGalleryPair(styleId);
  logger.info(result, "Saved Explore pair review finished");
  if (result.status === "rejected") process.exitCode = 1;
  else {
    // Promote only this reviewed style, its claim, its source observation and
    // spent counters. Preserve the rest of the existing bundled catalogue.
    const snapshot = await exportExploreSnapshot();
    const seedPath = new URL("../data/explore-seed.json", import.meta.url);
    const seed = JSON.parse(await readFile(seedPath, "utf8"));
    const style = snapshot.styles.find((row) => row.id === styleId)!;
    const day = new Date().toISOString().slice(0, 10);
    const merge = <T,>(existing: T[], added: T[], key: (row: T) => string) =>
      [...new Map([...existing, ...added].map((row) => [key(row), row])).values()];
    seed.styles = merge(seed.styles, snapshot.styles.filter((row) =>
      row.id === styleId || row.id === `saved-pair-review-${styleId}`), (row) => row.id);
    seed.observations = merge(seed.observations, snapshot.observations.filter((row) =>
      row.postId === style.postId), (row) => row.postId);
    seed.runs = merge(seed.runs, snapshot.runs.filter((row) => row.day === day), (row) => row.day);
    seed.generatedAt = snapshot.generatedAt;
    const verified = await restoreExploreSnapshot(seed);
    if (verified.insertedStyles !== 0) throw new Error("Promotion snapshot unexpectedly inserted a style during validation.");
    await writeFile(seedPath, JSON.stringify(seed, null, 2) + "\n");
    logger.info({ styleId, idempotentRestoreVerified: true }, "Reviewed pair prepared for publishing; production unchanged");
  }
} catch (error) {
  logger.error({ err: error }, "Saved Explore pair recovery failed");
  process.exitCode = 1;
} finally {
  await pool.end();
}
