import { db, placesTable } from "@workspace/db";
import { inArray, sql } from "drizzle-orm";
import type { Logger } from "pino";
import type { ExtractedStop, GeocodedStop } from "./types";

function normalizeName(canonical: string): string {
  return canonical
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}\s,]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

interface GoogleAddressComponent {
  short_name: string;
  long_name: string;
  types: string[];
}

interface GoogleResult {
  formatted_address: string;
  geometry: {
    location: { lat: number; lng: number };
    viewport?: {
      northeast: { lat: number; lng: number };
      southwest: { lat: number; lng: number };
    };
  };
  place_id: string;
  types: string[];
  address_components: GoogleAddressComponent[];
}

interface GoogleResponse {
  status: string;
  results: GoogleResult[];
  error_message?: string;
}

async function googleGeocode(
  canonical: string,
  apiKey: string,
  logger: Logger
): Promise<GoogleResult | null> {
  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(canonical)}&key=${apiKey}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) {
      logger.warn({ status: res.status, canonical }, "google geocode: HTTP error");
      return null;
    }
    const json = (await res.json()) as GoogleResponse;
    if (json.status !== "OK" || json.results.length === 0) {
      if (json.status !== "ZERO_RESULTS") {
        logger.warn({ status: json.status, error: json.error_message, canonical }, "google geocode: non-OK status");
      }
      return null;
    }
    return json.results[0];
  } catch (err) {
    logger.warn({ err, canonical }, "google geocode: request failed");
    return null;
  }
}

function extractCountryAndRegion(components: GoogleAddressComponent[]): { countryCode: string | null; region: string | null } {
  let countryCode: string | null = null;
  let region: string | null = null;
  for (const c of components) {
    if (c.types.includes("country")) countryCode = c.short_name;
    if (c.types.includes("administrative_area_level_1")) region = c.long_name;
  }
  return { countryCode, region };
}

function describeFromTypes(types: string[]): string | null {
  const tags: string[] = [];
  if (types.includes("airport")) tags.push("airport");
  if (types.includes("park") || types.includes("national_park")) tags.push("park");
  if (types.includes("natural_feature")) tags.push("natural feature");
  if (types.includes("tourist_attraction")) tags.push("tourist attraction");
  if (types.includes("locality")) tags.push("city");
  if (types.includes("neighborhood")) tags.push("neighborhood");
  if (types.includes("lodging")) tags.push("lodging");
  return tags.length > 0 ? tags.join(", ") : null;
}

export interface GeocodeBatchResult {
  stops: GeocodedStop[];
  cacheHits: number;
  cacheMisses: number;
  apiSuccesses: number;
  apiFailures: number;
}

export async function geocodeBatch(
  extracted: ExtractedStop[],
  logger: Logger
): Promise<GeocodeBatchResult> {
  if (extracted.length === 0) {
    return { stops: [], cacheHits: 0, cacheMisses: 0, apiSuccesses: 0, apiFailures: 0 };
  }

  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    logger.warn("geocodeBatch: GOOGLE_MAPS_API_KEY missing — geocoding disabled");
  }

  // Build normalized keys (preserve order, dedupe)
  const normalizedByStop = extracted.map((s) => normalizeName(s.canonical));
  const uniqueKeys = Array.from(new Set(normalizedByStop));

  // Step 1: cache lookup (one batched query)
  const rows = await db
    .select()
    .from(placesTable)
    .where(inArray(placesTable.normalizedName, uniqueKeys));

  const cache = new Map<string, typeof rows[number]>();
  for (const r of rows) cache.set(r.normalizedName, r);

  const cacheHits = uniqueKeys.filter((k) => cache.has(k)).length;
  const missingKeys = uniqueKeys.filter((k) => !cache.has(k));

  // Step 2: geocode misses in parallel (only if API key present)
  let apiSuccesses = 0;
  let apiFailures = 0;
  if (apiKey && missingKeys.length > 0) {
    // Map normalized key back to its first canonical/raw appearance
    const keyToCanonical = new Map<string, ExtractedStop>();
    for (let i = 0; i < extracted.length; i++) {
      const k = normalizedByStop[i];
      if (!keyToCanonical.has(k)) keyToCanonical.set(k, extracted[i]);
    }

    const fetched = await Promise.all(
      missingKeys.map(async (key) => {
        const stop = keyToCanonical.get(key)!;
        const result = await googleGeocode(stop.canonical, apiKey, logger);
        return { key, stop, result };
      })
    );

    // Step 3: write to cache (upserts run in parallel)
    await Promise.all(
      fetched.map(async ({ key, stop, result }) => {
        if (!result) {
          apiFailures++;
          return;
        }
        apiSuccesses++;
        const { countryCode, region } = extractCountryAndRegion(result.address_components);
        const description = describeFromTypes(result.types);
        const bbox = result.geometry.viewport;

        try {
          const [inserted] = await db
            .insert(placesTable)
            .values({
              normalizedName: key,
              displayName: result.formatted_address,
              latitude: result.geometry.location.lat,
              longitude: result.geometry.location.lng,
              bboxNorth: bbox?.northeast.lat ?? null,
              bboxSouth: bbox?.southwest.lat ?? null,
              bboxEast: bbox?.northeast.lng ?? null,
              bboxWest: bbox?.southwest.lng ?? null,
              countryCode,
              region,
              featureType: stop.kind,
              description,
              googlePlaceId: result.place_id,
              source: "google",
              hits: 1,
            })
            .onConflictDoUpdate({
              target: placesTable.normalizedName,
              set: {
                hits: sql`${placesTable.hits} + 1`,
                updatedAt: new Date(),
              },
            })
            .returning();
          cache.set(key, inserted);
        } catch (err) {
          logger.warn({ err, key }, "geocodeBatch: insert failed");
        }
      })
    );
  }

  // Bump hits for pre-existing cache hits (best-effort, fire and forget).
  // Counts at the unique-key level (one increment per key per request),
  // not per occurrence — sufficient for usage analytics.
  const hitKeys = uniqueKeys.filter((k) => rows.some((r) => r.normalizedName === k));
  if (hitKeys.length > 0) {
    db.update(placesTable)
      .set({ hits: sql`${placesTable.hits} + 1`, updatedAt: new Date() })
      .where(inArray(placesTable.normalizedName, hitKeys))
      .catch((err) => logger.warn({ err }, "geocodeBatch: hit-counter update failed"));
  }

  // Step 4: assemble output preserving extraction order
  const stops: GeocodedStop[] = [];
  for (let i = 0; i < extracted.length; i++) {
    const k = normalizedByStop[i];
    const row = cache.get(k);
    if (!row) continue; // skip stops we couldn't geocode
    stops.push({
      ...extracted[i],
      latitude: row.latitude,
      longitude: row.longitude,
      displayName: row.displayName,
      countryCode: row.countryCode,
      region: row.region,
      description: row.description,
      bbox: row.bboxNorth != null && row.bboxSouth != null && row.bboxEast != null && row.bboxWest != null
        ? { north: row.bboxNorth, south: row.bboxSouth, east: row.bboxEast, west: row.bboxWest }
        : null,
    });
  }

  return {
    stops,
    cacheHits,
    cacheMisses: missingKeys.length,
    apiSuccesses,
    apiFailures,
  };
}
