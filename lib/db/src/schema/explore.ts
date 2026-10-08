import { pgTable, text, integer, timestamp, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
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
  discoveredAt: timestamp("discovered_at", { withTimezone: true }).notNull().defaultNow(),
});
export const exploreRunsTable = pgTable("explore_runs", {
  day: date("day", { mode: "string" }).primaryKey(),
  status: text("status").notNull().default("running"),
  message: text("message"),
  generated: integer("generated").notNull().default(0),
  imageAttempts: integer("image_attempts").notNull().default(0),
  discoveryRetries: integer("discovery_retries").notNull().default(0),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
});
export const insertExploreStyleSchema = createInsertSchema(exploreStylesTable).omit({ discoveredAt: true });
export type InsertExploreStyle = z.infer<typeof insertExploreStyleSchema>;
export type ExploreStyleRow = typeof exploreStylesTable.$inferSelect;
export const insertExploreRunSchema = createInsertSchema(exploreRunsTable).omit({ startedAt: true });
export type InsertExploreRun = z.infer<typeof insertExploreRunSchema>;
