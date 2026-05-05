import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const generationsTable = pgTable("generations", {
  id: uuid("id").defaultRandom().primaryKey(),
  itinerary: text("itinerary").notNull(),
  title: text("title"),
  styleId: text("style_id").notNull(),
  styleName: text("style_name").notNull(),
  prompt: text("prompt").notNull(),
  imageBase64: text("image_base64").notNull(),
  language: text("language").notNull().default("en"),
  geoContext: text("geo_context"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertGenerationSchema = createInsertSchema(generationsTable).omit(
  { id: true, createdAt: true }
);
export type InsertGeneration = z.infer<typeof insertGenerationSchema>;
export type Generation = typeof generationsTable.$inferSelect;
