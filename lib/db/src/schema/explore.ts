import { pgTable, text, integer, timestamp, date, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const exploreStylesTable = pgTable("explore_styles", {
  id: text("id").primaryKey(),
  postId: text("post_id").notNull().unique(),
  origin: text("origin").notNull().default("x"),
  title: text("title").notNull(),
  description: text("description").notNull(),
  author: text("author").notNull(),
  sourceUrl: text("source_url").notNull(),
  promptSourceUrl: text("prompt_source_url").notNull(),
  originalPrompt: text("original_prompt").notNull(),
  adaptedPrompt: text("adapted_prompt").notNull(),
  sampleItinerary: text("sample_itinerary").notNull(),
  objectPath: text("object_path"),
  likes: integer("likes").notNull().default(0),
  reposts: integer("reposts").notNull().default(0),
  score: integer("score").notNull().default(0),
  status: text("status").notNull().default("pending"),
  evidence: jsonb("evidence"),
  discoveredAt: timestamp("discovered_at", { withTimezone: true }).notNull().defaultNow(),
});
export const exploreRunsTable = pgTable("explore_runs", {
  day: date("day", { mode: "string" }).primaryKey(),
  status: text("status").notNull().default("running"),
  message: text("message"),
  generated: integer("generated").notNull().default(0),
  imageAttempts: integer("image_attempts").notNull().default(0),
  discoveryRetries: integer("discovery_retries").notNull().default(0),
  xRequests: integer("x_requests").notNull().default(0),
  searchRequests: integer("search_requests").notNull().default(0),
  analysisRequests: integer("analysis_requests").notNull().default(0),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
});
export const insertExploreStyleSchema = createInsertSchema(exploreStylesTable).omit({ discoveredAt: true });
export type InsertExploreStyle = z.infer<typeof insertExploreStyleSchema>;
export type ExploreStyleRow = typeof exploreStylesTable.$inferSelect;
export const insertExploreRunSchema = createInsertSchema(exploreRunsTable).omit({ startedAt: true });
export type InsertExploreRun = z.infer<typeof insertExploreRunSchema>;

// Public-source research, separate from the reusable, published style catalogue.
export const exploreObservationsTable = pgTable("explore_observations", {
  postId: text("post_id").primaryKey(),
  styleKey: text("style_key").notNull(),
  observedAt: timestamp("observed_at", { withTimezone: true }).notNull().defaultNow(),
  evidence: jsonb("evidence").notNull(),
});
export const insertExploreObservationSchema = createInsertSchema(exploreObservationsTable);
export type InsertExploreObservation = z.infer<typeof insertExploreObservationSchema>;

// Explicit, operator-authorized test runs have a separate durable ledger.
// A unique UTC day prevents repeating the one-extra-image test after a restart.
export const exploreManualRunsTable = pgTable("explore_manual_runs", {
  day: date("day", { mode: "string" }).primaryKey(),
  status: text("status").notNull().default("running"),
  message: text("message"),
  generated: integer("generated").notNull().default(0),
  imageAttempts: integer("image_attempts").notNull().default(0),
  recoveryAttempts: integer("recovery_attempts").notNull().default(0),
  sourcePostIds: jsonb("source_post_ids").$type<string[]>().notNull().default([]),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
});

// The admin prompt test is a single latest-result record. The existing
// explore_manual_runs day row remains the durable one-image-per-day claim.
export const exploreManualStyleTestsTable = pgTable("explore_manual_style_tests", {
  id: text("id").primaryKey(),
  day: date("day", { mode: "string" }).notNull(),
  status: text("status").notNull().default("running"),
  inputType: text("input_type").notNull(),
  inputText: text("input_text").notNull(),
  sourcePostUrl: text("source_post_url"),
  promptSourceUrl: text("prompt_source_url"),
  sourceImageUrl: text("source_image_url"),
  sourceObjectPath: text("source_object_path"),
  sourceAuthor: text("source_author"),
  title: text("title"),
  description: text("description"),
  originalPrompt: text("original_prompt"),
  adaptedPrompt: text("adapted_prompt"),
  adaptationNotes: text("adaptation_notes"),
  objectPath: text("object_path"),
  quality: jsonb("quality"),
  message: text("message"),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
});

export const exploreStyleSnapshotSchema = createSelectSchema(exploreStylesTable, {
  discoveredAt: z.coerce.date(),
});
export const exploreRunSnapshotSchema = createSelectSchema(exploreRunsTable, {
  startedAt: z.coerce.date(), finishedAt: z.coerce.date().nullable(),
});
export const exploreObservationSnapshotSchema = createSelectSchema(exploreObservationsTable, {
  observedAt: z.coerce.date(),
});
export const exploreManualRunSnapshotSchema = createSelectSchema(exploreManualRunsTable, {
  startedAt: z.coerce.date(), finishedAt: z.coerce.date().nullable(),
});
