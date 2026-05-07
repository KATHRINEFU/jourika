import type { Logger } from "pino";

interface GoogleGeocodeAddressComponent {
  short_name: string;
  long_name: string;
  types: string[];
}

interface GoogleGeocodeResult {
  formatted_address: string;
  types: string[];
  address_components: GoogleGeocodeAddressComponent[];
}

interface GoogleGeocodeResponse {
  status: string;
  results: GoogleGeocodeResult[];
  error_message?: string;
}

export interface ValidateResult {
  valid: boolean;
  displayName?: string;
  reason?: "not_found" | "service_unavailable";
}

/**
 * Validate that a destination string corresponds to a real geographic place.
 * Uses the Google Geocoding API. We accept results that look like a country,
 * region, locality, neighborhood, or other geographic feature — and reject
 * results that only resolve to a street address or a single business, since
 * those are too narrow to be a "destination" for a multi-day trip.
 *
 * On API/network failure we return `service_unavailable` (the route then lets
 * the user proceed) rather than blocking them on a transient outage.
 */
export async function validateDestination(
  raw: string,
  logger: Logger
): Promise<ValidateResult> {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    logger.warn("validateDestination: GOOGLE_MAPS_API_KEY missing — skipping check");
    return { valid: true, reason: "service_unavailable" };
  }

  const trimmed = raw.trim();
  if (!trimmed) return { valid: false, reason: "not_found" };

  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(trimmed)}&key=${apiKey}`;
  let json: GoogleGeocodeResponse;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) {
      logger.warn({ status: res.status }, "validateDestination: HTTP error");
      return { valid: true, reason: "service_unavailable" };
    }
    json = (await res.json()) as GoogleGeocodeResponse;
  } catch (err) {
    logger.warn({ err }, "validateDestination: request failed");
    return { valid: true, reason: "service_unavailable" };
  }

  if (json.status === "ZERO_RESULTS" || !json.results?.length) {
    return { valid: false, reason: "not_found" };
  }
  if (json.status !== "OK") {
    logger.warn({ status: json.status, error: json.error_message }, "validateDestination: non-OK status");
    return { valid: true, reason: "service_unavailable" };
  }

  // Accept geographic-scale results; reject pure street/business hits.
  const ACCEPT_TYPES = new Set([
    "country",
    "administrative_area_level_1",
    "administrative_area_level_2",
    "administrative_area_level_3",
    "locality",
    "sublocality",
    "neighborhood",
    "natural_feature",
    "park",
    "tourist_attraction",
    "colloquial_area",
    "political",
    "continent",
    "archipelago",
    "island",
  ]);

  const top = json.results[0];
  const isGeographic = top.types.some((t) => ACCEPT_TYPES.has(t));
  if (!isGeographic) {
    return { valid: false, reason: "not_found" };
  }

  return { valid: true, displayName: top.formatted_address };
}
