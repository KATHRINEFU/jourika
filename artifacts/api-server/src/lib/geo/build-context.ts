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

// Convert a bearing (0° = N) to an analog-clock position. Image models follow
// clock positions ("at 9 o'clock") more reliably than abstract compass codes.
function bearingToClock(bearing: number): string {
  const hour = Math.round(bearing / 30) % 12;
  return `${hour === 0 ? 12 : hour} o'clock`;
}

function bearingDeg(fromLat: number, fromLng: number, toLat: number, toLng: number): number {
  const dLng = toRad(toLng - fromLng);
  const lat1 = toRad(fromLat);
  const lat2 = toRad(toLat);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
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

export function buildGeoContext(
  stops: GeocodedStop[],
  geographicTheme?: string | null
): string {
  if (stops.length === 0) return "";

  const themeLine = geographicTheme && geographicTheme.trim().length > 0
    ? `- TRIP GEOGRAPHIC THEME (this defines what the map MUST emphasize visually — render the named natural feature large and prominent, not as a tiny background detail): ${geographicTheme.trim()}`
    : null;

  const orientationLine =
    `- MAP ORIENTATION: NORTH MUST BE AT THE TOP of the image, SOUTH AT THE BOTTOM, EAST ON THE RIGHT, WEST ON THE LEFT. Do NOT rotate, mirror, or flip the map. All compass directions given below assume this standard orientation.`;

  // Single stop — minimal context
  if (stops.length === 1) {
    const s = stops[0];
    const where = [s.region, s.countryCode].filter(Boolean).join(", ");
    const out = [
      `GEOGRAPHIC LAYOUT (use this to anchor the map):`,
      orientationLine,
      `- Single destination: ${s.displayName}${where ? ` — in ${where}` : ""}.`,
      `- The map should center on this location, with ${s.description ?? "the landmark"} prominently featured.`,
    ];
    if (themeLine) out.push(themeLine);
    return out.join("\n");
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

  const uniqueOutliers = dedupeByName(outliers);
  const lines: string[] = [];
  lines.push(`GEOGRAPHIC LAYOUT (use these to position stops accurately on the map):`);
  lines.push(orientationLine);
  if (themeLine) lines.push(themeLine);

  // Loop detection: if the last day's cluster center is close to the first
  // day's cluster center (relative to overall span), the trip forms a loop —
  // tell the model so it draws a closing route segment and centers the loop's
  // interior (often a lake, bay, or city core) prominently.
  let loopDetected = false;
  {
    const dayMap = new Map<number, GeocodedStop[]>();
    for (const s of framingStops) {
      const arr = dayMap.get(s.day) ?? [];
      arr.push(s);
      dayMap.set(s.day, arr);
    }
    const dayNums = Array.from(dayMap.keys()).filter((d) => d > 0).sort((a, b) => a - b);
    if (dayNums.length >= 3) {
      const firstC = clusterCenter(dayMap.get(dayNums[0])!);
      const lastC = clusterCenter(dayMap.get(dayNums[dayNums.length - 1])!);
      const closeKm = haversineKm(firstC, lastC);
      // Day-clusters within 25% of total span (and <80km absolute) ⇒ loop.
      if (closeKm < Math.min(80, span * 0.25) && span > 5) {
        loopDetected = true;
        // Compute each day's compass position relative to the loop's center.
        // Map 8-point compass to canvas-corner language the image model
        // follows more reliably than abstract bearings.
        type PerimeterEntry = {
          day: number;
          names: string;
          compass: string;
          corner: string;
          clock: string;
          bearing: number;
        };
        const perimeterEntries: PerimeterEntry[] = [];
        for (const day of dayNums) {
          const stops = dayMap.get(day)!;
          const dc = clusterCenter(stops);
          const names = Array.from(new Set(stops.map(placeName))).join(", ");
          const distFromCenter = haversineKm(dc, centroid);
          if (distFromCenter < 0.5) {
            perimeterEntries.push({
              day,
              names,
              compass: "center",
              corner: "center of the map",
              clock: "center",
              bearing: 0,
            });
            continue;
          }
          const bearing = bearingDeg(centroid.lat, centroid.lng, dc.lat, dc.lng);
          const compass = bearingToCompass(centroid.lat, centroid.lng, dc.lat, dc.lng);
          perimeterEntries.push({
            day,
            names,
            compass,
            corner: compassToCanvasCorner(compass),
            clock: bearingToClock(bearing),
            bearing,
          });
        }

        // Detect loop direction (clockwise vs counter-clockwise) by checking
        // the sign of consecutive bearing changes around the centroid.
        let bearingSum = 0;
        let prevBearing: number | null = null;
        for (const e of perimeterEntries) {
          if (prevBearing !== null) {
            let delta = e.bearing - prevBearing;
            if (delta > 180) delta -= 360;
            if (delta < -180) delta += 360;
            bearingSum += delta;
          }
          prevBearing = e.bearing;
        }
        const loopDirection =
          bearingSum > 0 ? "clockwise" : "counter-clockwise";

        lines.push(
          `- LOOP TRIP around a central feature: the last day's stops end near the first day's stops (${Math.round(closeKm)}km apart, vs. total span ~${Math.round(span)}km). The trip forms a ${loopDirection} loop around a central geographic feature.`
        );
        lines.push(
          `  • CENTRAL FEATURE SIZING (MANDATORY): the central feature named in the GEOGRAPHIC THEME above (lake / bay / valley / mountain / city core — whatever the trip encloses) MUST be drawn LARGE, occupying roughly the middle 40–60% of the canvas. Do NOT shrink it to a small background detail or tiny corner element. Every viewer must immediately see that the trip wraps around this feature.`
        );
        lines.push(
          `  • MANDATORY PLACEMENT OF EACH DAY'S STOPS AROUND THE CENTRAL FEATURE (north-up; clock positions are read on the map as if it were a clock face with 12 at top/north, 3 at right/east, 6 at bottom/south, 9 at left/west). Each day's stops MUST be drawn at the position listed below — these positions override any other framing instinct:`
        );
        for (const e of perimeterEntries) {
          if (e.compass === "center") {
            lines.push(`    - Day ${e.day} (${e.names}) → draw at the center of the map.`);
          } else {
            lines.push(
              `    - Day ${e.day} (${e.names}) → at the ${e.clock} position on the central feature's perimeter (${e.compass} side) → draw in the ${e.corner} of the map.`
            );
          }
        }
        lines.push(
          `  • ROUTE PATH: draw the route as a continuous loop that physically traces the perimeter of the central feature in ${loopDirection} order (Day ${dayNums.join(" → Day ")}), then closes back to Day ${dayNums[0]}. The route line MUST NOT cut across the middle of the central feature — it must follow the feature's outer edge.`
        );
        lines.push(
          `  • DO NOT swap or shuffle day positions. If Day X is listed at the 3 o'clock position, it MUST appear on the right side of the map, not anywhere else.`
        );

        // ASCII layout sketch — image models follow visual/spatial layouts in
        // text far better than verbal compass descriptions. Build a 3×3 grid
        // (NW/N/NE — W/Center/E — SW/S/SE) and drop each day's label into the
        // right cell so the model can literally copy the layout.
        const cells: Record<string, string[]> = {
          NW: [], N: [], NE: [],
          W: [], C: [], E: [],
          SW: [], S: [], SE: [],
        };
        for (const e of perimeterEntries) {
          const key = e.compass === "center" ? "C" : e.compass;
          cells[key].push(`D${e.day}`);
        }
        const fmt = (key: string, width: number): string => {
          const txt = cells[key].length === 0 ? "·" : cells[key].join("+");
          const pad = Math.max(0, width - txt.length);
          const left = Math.floor(pad / 2);
          const right = pad - left;
          return " ".repeat(left) + txt + " ".repeat(right);
        };
        const W = 12;
        const totalInside = W * 3 + 2; // 3 cells + 2 separators
        const centerTop = " CENTRAL ".padStart(Math.ceil((W + 9) / 2), " ").padEnd(W, " ");
        const centerBot = " FEATURE ".padStart(Math.ceil((W + 9) / 2), " ").padEnd(W, " ");
        const northBanner = ` NORTH (top of image) `.padStart(Math.ceil((totalInside + 22) / 2), " ").padEnd(totalInside, " ");
        const southBanner = ` SOUTH (bottom of image) `.padStart(Math.ceil((totalInside + 25) / 2), " ").padEnd(totalInside, " ");
        const sketchLines = [
          `         N`,
          `         ↑`,
          `         │`,
          ` ${northBanner}`,
          `┌${"─".repeat(W)}┬${"─".repeat(W)}┬${"─".repeat(W)}┐`,
          `│${fmt("NW", W)}│${fmt("N", W)}│${fmt("NE", W)}│`,
          `├${"─".repeat(W)}┼${"─".repeat(W)}┼${"─".repeat(W)}┤   W ←──┼──→ E`,
          `│${fmt("W", W)}│${centerTop}│${fmt("E", W)}│`,
          `│${" ".repeat(W)}│${centerBot}│${" ".repeat(W)}│`,
          `├${"─".repeat(W)}┼${"─".repeat(W)}┼${"─".repeat(W)}┤`,
          `│${fmt("SW", W)}│${fmt("S", W)}│${fmt("SE", W)}│`,
          `└${"─".repeat(W)}┴${"─".repeat(W)}┴${"─".repeat(W)}┘`,
          ` ${southBanner}`,
          `         │`,
          `         ↓`,
          `         S`,
        ];
        lines.push(
          `  • MAP LAYOUT SKETCH — the sketch below shows the EXACT placement of each day on the final image. Copy it 1:1. The left column is the WEST side of the image (your left as a viewer looking at the map), the right column is the EAST side (your right). Do NOT mirror or flip horizontally. D1 = Day 1's stops, D2 = Day 2's stops, etc. The central feature fills the middle cell and visually extends across most of the image:`
        );
        for (const sl of sketchLines) {
          lines.push(`    ${sl}`);
        }
        lines.push(
          `  • COMPASS / MIRROR CHECK: a viewer looking at the finished map sees NORTH at the top, SOUTH at the bottom, EAST on their right, WEST on their left. The route must read as ${loopDirection} when read in that orientation. If you would otherwise draw it ${loopDirection === "clockwise" ? "counter-clockwise" : "clockwise"}, you have mirrored the map — flip it back so east is on the right.`
        );
      }
    }
  }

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
      extremes.push(`${placeName(southStop)} (south) to ${placeName(northStop)} (north)`);
    }
    if (westStop !== eastStop) {
      extremes.push(`${placeName(westStop)} (west) to ${placeName(eastStop)} (east)`);
    }
    if (extremes.length > 0) {
      lines.push(`- Bounding box: ${extremes.join("; ")}`);
    }

    // Named left/right/top/bottom anchors. Image models (including
    // gpt-image-2) reliably mirror east↔west when given only abstract
    // compass words, so we pin the actual extreme PLACES to concrete image
    // edges. Naming a real place ("X must be on the left edge") is far more
    // robust than "west is on the left". This is the strongest single guard
    // against the map being flipped horizontally.
    const anchors: string[] = [];
    if (westStop !== eastStop) {
      anchors.push(
        `${placeName(westStop)} is the WEST-MOST stop → it MUST be drawn on the LEFT side of the image. ${placeName(eastStop)} is the EAST-MOST stop → it MUST be drawn on the RIGHT side of the image`
      );
    }
    if (northStop !== southStop) {
      anchors.push(
        `${placeName(northStop)} is the NORTH-MOST stop → it MUST be drawn toward the TOP. ${placeName(southStop)} is the SOUTH-MOST stop → it MUST be drawn toward the BOTTOM`
      );
    }
    if (anchors.length > 0) {
      lines.push(`- EDGE ANCHORS (MANDATORY — these fix the map orientation and prevent mirroring/flipping):`);
      for (const a of anchors) lines.push(`  • ${a}.`);
      if (westStop !== eastStop) {
        lines.push(
          `  • SANITY CHECK: if ${placeName(westStop)} ends up on the right or ${placeName(eastStop)} ends up on the left, you have mirrored the image horizontally — flip it back so east is on the right.`
        );
      }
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
      return `${placeName(o)}${where ? ` (${where})` : ""} — ${compass}, ${distanceLabel(dist)}`;
    });
    lines.push(
      `- Long-haul connections (show as labeled arrows leaving the map, not as on-map stops): ${conns.join("; ")}`
    );
  }

  // Group stops by day so the model gets per-day cluster placement guidance
  // (this is what gets the routes color-coded correctly and prevents days
  // bleeding into each other's regions of the map).
  const dayGroups = new Map<number, GeocodedStop[]>();
  for (const s of framingStops) {
    const arr = dayGroups.get(s.day) ?? [];
    arr.push(s);
    dayGroups.set(s.day, arr);
  }
  const dayNumbers = Array.from(dayGroups.keys())
    .filter((d) => d > 0)
    .sort((a, b) => a - b);

  if (dayNumbers.length >= 2 && !loopDetected) {
    lines.push(``);

    // For long trips (8+ days), collapse consecutive days that share a
    // location into day-range "legs" (e.g. "Days 1–3: Tokyo"). Otherwise
    // the per-day list overwhelms the prompt and the image model paints
    // every day as its own distinct region, even when several days clearly
    // belong to one city. The legs become the primary placement units; we
    // still list each day's stops underneath so no place is dropped.
    const useLegs = dayNumbers.length > 7;
    // Days whose cluster centers are within this radius are considered the
    // "same place" for grouping purposes. ~40km comfortably covers a city +
    // its day-trip orbit (e.g. Tokyo + Kamakura) without merging clearly
    // separate hubs (e.g. Tokyo + Kyoto).
    const SAME_LOCATION_KM = 40;

    type Leg = { days: number[]; center: { lat: number; lng: number; spanKm: number } };
    const legs: Leg[] = [];
    if (useLegs) {
      for (const day of dayNumbers) {
        const dc = clusterCenter(dayGroups.get(day)!);
        const tail = legs[legs.length - 1];
        if (tail && haversineKm(tail.center, dc) <= SAME_LOCATION_KM) {
          tail.days.push(day);
          tail.center = clusterCenter(
            tail.days.flatMap((d) => dayGroups.get(d)!)
          );
        } else {
          legs.push({ days: [day], center: dc });
        }
      }
    }

    if (useLegs && legs.length < dayNumbers.length) {
      const fmtRange = (days: number[]) =>
        days.length === 1
          ? `Day ${days[0]}`
          : `Days ${days[0]}–${days[days.length - 1]}`;

      lines.push(
        `Trip legs (${legs.length} location${legs.length === 1 ? "" : "s"} across ${dayNumbers.length} days) — consecutive days at the same location are grouped. Treat each LEG as one region of the map with one shared route color; draw legs in separate regions and connect them with a single inter-leg route line in numerical order:`
      );

      const anchorLeg = legs[0];
      const anchorCenter = anchorLeg.center;

      for (const leg of legs) {
        const label = fmtRange(leg.days);
        const allStops = leg.days.flatMap((d) => dayGroups.get(d)!);
        const uniqueNames = Array.from(new Set(allStops.map(placeName))).join(", ");

        let placement: string;
        if (leg === anchorLeg) {
          const distFromCentroid = haversineKm(leg.center, centroid);
          const corner =
            distFromCentroid < 0.5
              ? "center of the map"
              : `${compassToCanvasCorner(
                  bearingToCompass(centroid.lat, centroid.lng, leg.center.lat, leg.center.lng)
                )} of the map`;
          placement = `the trip's anchor leg → draw in the ${corner}`;
        } else {
          const distFromAnchor = haversineKm(leg.center, anchorCenter);
          const compassFromAnchor = bearingToCompass(
            anchorCenter.lat,
            anchorCenter.lng,
            leg.center.lat,
            leg.center.lng
          );
          const distFromCentroid = haversineKm(leg.center, centroid);
          const corner =
            distFromCentroid < 0.5
              ? "center of the map"
              : `${compassToCanvasCorner(
                  bearingToCompass(centroid.lat, centroid.lng, leg.center.lat, leg.center.lng)
                )} of the map`;
          placement = `~${Math.round(distFromAnchor)}km ${compassFromAnchor} of the anchor leg → draw in the ${corner}`;
        }

        const internalSpan =
          leg.center.spanKm > 1
            ? `, spans ~${Math.round(leg.center.spanKm)}km internally`
            : ``;
        lines.push(`- ${label} (${uniqueNames}) — ${placement}${internalSpan}.`);
      }

      // Inter-leg route direction.
      const lastLeg = legs[legs.length - 1];
      if (lastLeg !== anchorLeg) {
        const totalRouteDist = haversineKm(anchorCenter, lastLeg.center);
        if (totalRouteDist > 0.5) {
          const overallDir = bearingToCompass(
            anchorCenter.lat,
            anchorCenter.lng,
            lastLeg.center.lat,
            lastLeg.center.lng
          );
          lines.push(``);
          lines.push(
            `Route direction: trip starts at ${fmtRange(anchorLeg.days)} and progresses through each leg in order, ending at ${fmtRange(lastLeg.days)} ~${Math.round(totalRouteDist)}km ${overallDir} of the start.`
          );
        }
      }
    } else {
      lines.push(
        `Per-day clusters — each day's stops belong together and must share a single distinct route color. Place each day's cluster in its own region of the map; DO NOT mix stops from different days into the same area:`
      );

      const anchorDay = dayNumbers[0];
      const anchorStops = dayGroups.get(anchorDay)!;
      const anchorCenter = clusterCenter(anchorStops);

      for (const day of dayNumbers) {
        const dayStops = dayGroups.get(day)!;
        const dc = clusterCenter(dayStops);
        const names = dayStops.map(placeName).join(", ");

        let placement: string;
        if (day === anchorDay) {
          const distFromCentroid = haversineKm(dc, centroid);
          const corner =
            distFromCentroid < 0.5
              ? "center of the map"
              : `${compassToCanvasCorner(
                  bearingToCompass(centroid.lat, centroid.lng, dc.lat, dc.lng)
                )} of the map`;
          placement = `the trip's anchor cluster → draw in the ${corner}`;
        } else {
          const distFromAnchor = haversineKm(dc, anchorCenter);
          const compassFromAnchor = bearingToCompass(
            anchorCenter.lat,
            anchorCenter.lng,
            dc.lat,
            dc.lng
          );
          const distFromCentroid = haversineKm(dc, centroid);
          const corner =
            distFromCentroid < 0.5
              ? "center of the map"
              : `${compassToCanvasCorner(
                  bearingToCompass(centroid.lat, centroid.lng, dc.lat, dc.lng)
                )} of the map`;
          placement = `~${Math.round(distFromAnchor)}km ${compassFromAnchor} of Day ${anchorDay} → draw in the ${corner}`;
        }

        const internalSpan =
          dc.spanKm > 1 ? `, spans ~${Math.round(dc.spanKm)}km internally` : ``;
        lines.push(`- Day ${day}: ${names} — ${placement}${internalSpan}.`);
      }

      // Inter-day route direction (anchor → last day).
      const lastDay = dayNumbers[dayNumbers.length - 1];
      if (lastDay !== anchorDay) {
        const lastCenter = clusterCenter(dayGroups.get(lastDay)!);
        const totalRouteDist = haversineKm(anchorCenter, lastCenter);
        if (totalRouteDist > 0.5) {
          const overallDir = bearingToCompass(
            anchorCenter.lat,
            anchorCenter.lng,
            lastCenter.lat,
            lastCenter.lng
          );
          lines.push(``);
          lines.push(
            `Route direction: trip starts on Day ${anchorDay} and progresses through each day's cluster in numerical order, ending on Day ${lastDay} ~${Math.round(totalRouteDist)}km ${overallDir} of the start.`
          );
        }
      }
    }
  } else {
    // Single day or no day labels — fall back to a flat per-stop list with
    // user-friendly names.
    lines.push(``);
    lines.push(`Stops with relative positions (from the trip's geographic center):`);

    const MAX_DETAILED_STOPS = 16;
    const detailed = framingStops.slice(0, MAX_DETAILED_STOPS);
    for (let i = 0; i < detailed.length; i++) {
      const s = detailed[i];
      const dist = haversineKm(
        { lat: centroid.lat, lng: centroid.lng },
        { lat: s.latitude, lng: s.longitude }
      );
      const compass =
        dist < 0.1
          ? "center"
          : bearingToCompass(centroid.lat, centroid.lng, s.latitude, s.longitude);
      const desc = s.description ? ` (${s.description})` : "";
      lines.push(
        `${i + 1}. ${placeName(s)}${desc} — ${compass === "center" ? "at center" : compass} of the map area, ${distanceLabel(dist)}`
      );
    }
    if (framingStops.length > MAX_DETAILED_STOPS) {
      const remainingNames = framingStops
        .slice(MAX_DETAILED_STOPS)
        .map(placeName)
        .join(", ");
      lines.push(
        `...plus ${framingStops.length - MAX_DETAILED_STOPS} more stops along the route: ${remainingNames}.`
      );
    }

    if (framingStops.length >= 2) {
      const first = framingStops[0];
      const last = framingStops[framingStops.length - 1];
      const routeDist = haversineKm(
        { lat: first.latitude, lng: first.longitude },
        { lat: last.latitude, lng: last.longitude }
      );
      if (routeDist > 0.5) {
        const routeCompass = bearingToCompass(
          first.latitude,
          first.longitude,
          last.latitude,
          last.longitude
        );
        lines.push(
          `Route direction: trip flows from ${placeName(first)} toward the ${routeCompass} ending at ${placeName(last)}.`
        );
      }
    }
  }

  return lines.join("\n");
}

/**
 * Render a stop with a recognizable, model-friendly name. Prefer the user's
 * original wording (`raw`) — e.g. "stanford university", "apple park visitor
 * center" — over the geocoder's formatted address ("450 Jane Stanford Way,
 * Stanford, CA 94305, USA"), which is opaque to the image model and was
 * causing it to ignore the geographic context entirely.
 */
function placeName(s: GeocodedStop): string {
  const raw = s.raw?.trim();
  if (raw && raw.length > 0) return raw;
  const canonicalShort = s.canonical?.split(",")[0]?.trim();
  if (canonicalShort) return canonicalShort;
  return s.displayName.split(",")[0].trim();
}

/** Center & internal span (bbox diagonal) of a group of stops. */
function clusterCenter(stops: GeocodedStop[]): {
  lat: number;
  lng: number;
  spanKm: number;
} {
  const lats = stops.map((s) => s.latitude);
  const lngs = stops.map((s) => s.longitude);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  return {
    lat: (minLat + maxLat) / 2,
    lng: (minLng + maxLng) / 2,
    spanKm: haversineKm(
      { lat: minLat, lng: minLng },
      { lat: maxLat, lng: maxLng }
    ),
  };
}
