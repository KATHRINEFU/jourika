import type { GeocodedStop } from "./types";

const EARTH_R_KM = 6371;

function toRad(d: number): number {
  return (d * Math.PI) / 180;
}

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sa =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_R_KM * Math.asin(Math.sqrt(sa));
}

function bearingToCompass(fromLat: number, fromLng: number, toLat: number, toLng: number): string {
  const dLng = toRad(toLng - fromLng);
  const lat1 = toRad(fromLat);
  const lat2 = toRad(toLat);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  let bearing = (Math.atan2(y, x) * 180) / Math.PI;
  bearing = (bearing + 360) % 360;
  // 8-point compass
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round(bearing / 45) % 8];
}

function compassToCanvasCorner(compass: string): string {
  switch (compass) {
    case "N": return "top-center";
    case "NE": return "upper-right";
    case "E": return "right-center";
    case "SE": return "lower-right";
    case "S": return "bottom-center";
    case "SW": return "lower-left";
    case "W": return "left-center";
    case "NW": return "upper-left";
    default: return "center";
  }
}

function spanLabel(km: number): string {
  if (km < 5) return "very compact (~city block scale)";
  if (km < 30) return `compact city scale (~${Math.round(km)}km)`;
  if (km < 150) return `regional (~${Math.round(km)}km)`;
  if (km < 800) return `multi-region (~${Math.round(km)}km)`;
  if (km < 3000) return `national (~${Math.round(km)}km)`;
  if (km < 8000) return `continental (~${Math.round(km)}km)`;
  return `intercontinental (~${Math.round(km)}km)`;
}

function distanceLabel(km: number): string {
  if (km < 0.5) return "right at center";
  if (km < 5) return "nearby (a short walk)";
  if (km < 30) return `~${Math.round(km)}km out`;
  if (km < 150) return `~${Math.round(km / 10) * 10}km out`;
  return `~${Math.round(km / 100) * 100}km out`;
}

function regionLabel(stops: GeocodedStop[]): string {
  const countries = new Set(stops.map((s) => s.countryCode).filter(Boolean));
  const regions = new Set(stops.map((s) => s.region).filter(Boolean));
  if (countries.size > 1) return `multi-country trip (${Array.from(countries).join(", ")})`;
  if (regions.size === 1) {
    const region = Array.from(regions)[0];
    const country = Array.from(countries)[0];
    return country ? `${region}, ${country}` : (region as string);
  }
  if (regions.size > 1) {
    const country = Array.from(countries)[0] ?? "";
    return `multiple regions${country ? ` in ${country}` : ""} (${Array.from(regions).join(", ")})`;
  }
  if (countries.size === 1) return Array.from(countries)[0] as string;
  return "various locations";
}

/**
 * Identify outlier stops that should be excluded from the map's primary frame
 * (e.g., a transcontinental flight bookending a city trip). For each stop we
 * compute the distance to its nearest neighbor; stops whose nearest-neighbor
 * distance is much larger than the median spacing are flagged as outliers.
 */
function detectOutliers(stops: GeocodedStop[]): {
  inliers: GeocodedStop[];
  outliers: GeocodedStop[];
} {
  if (stops.length < 4) return { inliers: stops, outliers: [] };

  // For each stop, find the distance to its nearest *distinct* neighbor.
  // Stops within 100m of each other (e.g., a round-trip airport that appears
  // on both Day 1 and the last day) are treated as the same location so a
  // duplicated outlier doesn't shield itself from detection.
  const nearestDist: number[] = stops.map((s, i) => {
    let best = Infinity;
    for (let j = 0; j < stops.length; j++) {
      if (i === j) continue;
      const d = haversineKm(
        { lat: s.latitude, lng: s.longitude },
        { lat: stops[j].latitude, lng: stops[j].longitude }
      );
      if (d < 0.1) continue; // same location — ignore
      if (d < best) best = d;
    }
    return best === Infinity ? 0 : best;
  });

  const sorted = [...nearestDist].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] || 0;
  // A candidate is "remote" when its nearest neighbor is BOTH far in absolute
  // terms (>500km, i.e. clearly beyond a long road-trip leg) AND much farther
  // than typical spacing (>10× median). 500km is intentionally conservative:
  // a Tokyo→Kyoto→Hiroshima style side trip stays on-map; only true long-haul
  // jumps (intercontinental flights, etc.) qualify.
  const inliers: GeocodedStop[] = [];
  const outliers: GeocodedStop[] = [];
  for (let i = 0; i < stops.length; i++) {
    const isOutlier =
      nearestDist[i] > 500 && nearestDist[i] > 10 * Math.max(median, 1);
    if (isOutlier) outliers.push(stops[i]);
    else inliers.push(stops[i]);
  }

  // Only commit to the outlier framing when there's a clearly dominant
  // cluster: inliers must be ≥75% of stops AND the outliers must collapse to
  // ≤2 unique locations (e.g., a single round-trip airport pair). Otherwise
  // we keep all stops to avoid silently suppressing legitimately-spread trips.
  const inlierFraction = inliers.length / stops.length;
  const uniqueOutlierLocs = new Set(
    outliers.map((o) => `${o.latitude.toFixed(2)},${o.longitude.toFixed(2)}`)
  ).size;
  if (
    inliers.length < 2 ||
    inlierFraction < 0.75 ||
    uniqueOutlierLocs > 2
  ) {
    return { inliers: stops, outliers: [] };
  }
  return { inliers, outliers };
}

/** Return outliers deduped by display name (a round-trip flight produces dup entries). */
function dedupeByName<T extends { displayName: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const it of items) {
    if (seen.has(it.displayName)) continue;
    seen.add(it.displayName);
    out.push(it);
  }
  return out;
}

export function buildGeoContext(stops: GeocodedStop[]): string {
  if (stops.length === 0) return "";

  // Single stop — minimal context
  if (stops.length === 1) {
    const s = stops[0];
    const where = [s.region, s.countryCode].filter(Boolean).join(", ");
    return [
      `GEOGRAPHIC LAYOUT (use this to anchor the map):`,
      `- Single destination: ${s.displayName}${where ? ` — in ${where}` : ""}.`,
      `- The map should center on this location, with ${s.description ?? "the landmark"} prominently featured.`,
    ].join("\n");
  }

  // Outlier-aware framing: keep the map focused on the dense cluster and
  // describe long-haul connections (e.g., transcontinental flights) separately.
  const { inliers: framingStops, outliers } = detectOutliers(stops);

  const lats = framingStops.map((s) => s.latitude);
  const lngs = framingStops.map((s) => s.longitude);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const centroid = {
    lat: (minLat + maxLat) / 2,
    lng: (minLng + maxLng) / 2,
  };

  // Diagonal of bounding box as the trip span
  const span = haversineKm({ lat: minLat, lng: minLng }, { lat: maxLat, lng: maxLng });

  // N/S/E/W extreme stops within the framing cluster (excludes outliers).
  let southStop = framingStops[0];
  let northStop = framingStops[0];
  let westStop = framingStops[0];
  let eastStop = framingStops[0];
  for (const s of framingStops) {
    if (s.latitude < southStop.latitude) southStop = s;
    if (s.latitude > northStop.latitude) northStop = s;
    if (s.longitude < westStop.longitude) westStop = s;
    if (s.longitude > eastStop.longitude) eastStop = s;
  }
  const shortName = (s: GeocodedStop) => s.displayName.split(",")[0];

  const uniqueOutliers = dedupeByName(outliers);
  const lines: string[] = [];
  lines.push(`GEOGRAPHIC LAYOUT (use these to position stops accurately on the map):`);

  if (uniqueOutliers.length > 0) {
    lines.push(
      `- Map focus: frame the map on the ${regionLabel(framingStops)} cluster (${spanLabel(span)}). Do NOT zoom out to fit long-haul flight endpoints — show those as inset arrows on the map edge.`
    );
  } else {
    lines.push(`- Region: ${regionLabel(framingStops)}`);
    lines.push(`- Total span: ${spanLabel(span)}`);
  }

  // Describe the geographic envelope when the framed area covers more than a single point.
  if (span > 1) {
    const extremes: string[] = [];
    if (southStop !== northStop) {
      extremes.push(`${shortName(southStop)} (south) to ${shortName(northStop)} (north)`);
    }
    if (westStop !== eastStop) {
      extremes.push(`${shortName(westStop)} (west) to ${shortName(eastStop)} (east)`);
    }
    if (extremes.length > 0) {
      lines.push(`- Bounding box: ${extremes.join("; ")}`);
    }
  }

  // Long-haul connections (transcontinental flights, etc.) — described
  // separately so they don't dominate the bbox / compass framing.
  if (uniqueOutliers.length > 0) {
    const conns = uniqueOutliers.map((o) => {
      const dist = haversineKm(
        { lat: centroid.lat, lng: centroid.lng },
        { lat: o.latitude, lng: o.longitude }
      );
      const compass = bearingToCompass(centroid.lat, centroid.lng, o.latitude, o.longitude);
      const where = [o.region, o.countryCode].filter(Boolean).join(", ");
      return `${shortName(o)}${where ? ` (${where})` : ""} — ${compass}, ${distanceLabel(dist)}`;
    });
    lines.push(
      `- Long-haul connections (show as labeled arrows leaving the map, not as on-map stops): ${conns.join("; ")}`
    );
  }

  lines.push(``);
  lines.push(`Stops with relative positions (from the trip's geographic center):`);

  // Cap detailed listing to keep the geo section within ~250 tokens.
  const MAX_DETAILED_STOPS = 12;
  const detailed = framingStops.slice(0, MAX_DETAILED_STOPS);
  for (let i = 0; i < detailed.length; i++) {
    const s = detailed[i];
    const dist = haversineKm({ lat: centroid.lat, lng: centroid.lng }, { lat: s.latitude, lng: s.longitude });
    const compass =
      dist < 0.1
        ? "center"
        : bearingToCompass(centroid.lat, centroid.lng, s.latitude, s.longitude);
    const desc = s.description ? ` (${s.description})` : "";
    lines.push(`${i + 1}. ${s.displayName}${desc} — ${compass === "center" ? "at center" : compass} of the map area, ${distanceLabel(dist)}`);
  }
  if (framingStops.length > MAX_DETAILED_STOPS) {
    const remainingNames = framingStops
      .slice(MAX_DETAILED_STOPS)
      .map((s) => shortName(s))
      .join(", ");
    lines.push(`...plus ${framingStops.length - MAX_DETAILED_STOPS} more stops along the route: ${remainingNames}.`);
  }

  // Canvas placement guidance — pulled from inliers only.
  lines.push(``);
  const placementHints: string[] = [];
  for (const s of framingStops.slice(0, 4)) {
    const dist = haversineKm({ lat: centroid.lat, lng: centroid.lng }, { lat: s.latitude, lng: s.longitude });
    if (dist < 0.1) continue;
    const compass = bearingToCompass(centroid.lat, centroid.lng, s.latitude, s.longitude);
    placementHints.push(`${s.displayName.split(",")[0]} in the ${compassToCanvasCorner(compass)}`);
  }
  if (placementHints.length > 0) {
    lines.push(`Canvas placement: ${placementHints.join("; ")}.`);
  }

  // Route direction (first → last) within the inlier cluster.
  if (framingStops.length >= 2) {
    const first = framingStops[0];
    const last = framingStops[framingStops.length - 1];
    const routeDist = haversineKm(
      { lat: first.latitude, lng: first.longitude },
      { lat: last.latitude, lng: last.longitude }
    );
    if (routeDist > 0.5) {
      const routeCompass = bearingToCompass(first.latitude, first.longitude, last.latitude, last.longitude);
      lines.push(`Route direction: trip flows from ${shortName(first)} toward the ${routeCompass} ending at ${shortName(last)}.`);
    }
  }

  return lines.join("\n");
}
