import { pgTable, text, timestamp, uuid, doublePrecision, integer, index } from "drizzle-orm/pg-core";

export const placesTable = pgTable(
  "places",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    normalizedName: text("normalized_name").notNull().unique(),
    displayName: text("display_name").notNull(),
    latitude: doublePrecision("latitude").notNull(),
    longitude: doublePrecision("longitude").notNull(),
    bboxNorth: doublePrecision("bbox_north"),
    bboxSouth: doublePrecision("bbox_south"),
    bboxEast: doublePrecision("bbox_east"),
    bboxWest: doublePrecision("bbox_west"),
    countryCode: text("country_code"),
    region: text("region"),
    featureType: text("feature_type"),
    description: text("description"),
    googlePlaceId: text("google_place_id"),
    source: text("source").notNull().default("google"),
    hits: integer("hits").notNull().default(1),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => ({
    normalizedNameIdx: index("places_normalized_name_idx").on(t.normalizedName),
  })
);

export type Place = typeof placesTable.$inferSelect;
export type InsertPlace = typeof placesTable.$inferInsert;
