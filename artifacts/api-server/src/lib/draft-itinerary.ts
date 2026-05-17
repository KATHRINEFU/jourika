import { openai } from "@workspace/integrations-openai-ai-server";
import type { Logger } from "pino";

const LANGUAGE_INSTRUCTIONS: Record<string, string> = {
  en: "Write the itinerary in English.",
  zh: "Write the itinerary in Simplified Chinese (中文).",
  es: "Write the itinerary in Spanish (Español).",
  fr: "Write the itinerary in French (Français).",
  de: "Write the itinerary in German (Deutsch).",
  ja: "Write the itinerary in Japanese (日本語).",
  ko: "Write the itinerary in Korean (한国語).",
  pt: "Write the itinerary in Portuguese (Português).",
  it: "Write the itinerary in Italian (Italiano).",
  ar: "Write the itinerary in Arabic (العربية).",
};

const DAY_LABELS: Record<string, (n: number) => string> = {
  en: (n) => `Day ${n}`,
  zh: (n) => `第${n}天`,
  es: (n) => `Día ${n}`,
  fr: (n) => `Jour ${n}`,
  de: (n) => `Tag ${n}`,
  ja: (n) => `${n}日目`,
  ko: (n) => `${n}일차`,
  pt: (n) => `Dia ${n}`,
  it: (n) => `Giorno ${n}`,
  ar: (n) => `اليوم ${n}`,
};

// Concise format: each day is a single line listing real, named places
// (neighborhoods, landmarks, restaurants, viewpoints) separated by commas.
// Example output:
//   Day 1: SF city: union square, chinatown (lunch), pier 39, lombard street
//   Day 2: poesia cafe, santa rosa (snoopy museum), napa
//   Day 3: stanford university, apple park visitor center, nvidia HQ
const SYSTEM_PROMPT = `You are an expert travel route planner generating compact, map-friendly itineraries.

Output a tight day-by-day list of REAL, SPECIFIC, NAMED, geocodable places.

CRITICAL — every single item must be a specific proper-noun place that can be found on Google Maps:
- ✅ GOOD: "Trevi Fountain", "Bar del Fico", "Galleria Borghese", "Trastevere", "Piazza Navona", "Da Enzo al 29", "Ponte Sant'Angelo"
- ❌ BAD: "ancient walls", "an old church", "a quiet bookstore", "handicraft market", "the garden", "a local cafe", "scenic viewpoint", "the old town", "a seaside restaurant", "sunset spot"
- If you cannot name a real specific place, DO NOT include a generic placeholder. Pick a different named place instead.
- Categories like "church", "park", "market", "cafe", "restaurant", "viewpoint" MUST always appear with a real proper name attached (e.g. "Mercato di Testaccio", NOT just "market").

Rules:
- One day per line:
  "<DayLabel>: <Named Place>, <Named Place>, <Named Place>"
- 3–7 named places per day.
- Use accurate native spellings of place names (preserve diacritics and local names; Chinese place names in 中文 should use their established translations — e.g. Dolomites = 多洛米蒂, NOT a phonetic guess).
- Keep each day geographically compact and logically sequenced.
- Realistic movement flow: breakfast/cafe → sights → sunset → dinner.
- Mix anchor landmarks with notable nearby supporting stops (specific cafes, named viewpoints, named markets, named neighborhoods).
- Prefer visually distinctive, well-known or locally famous places.
- Restaurants/cafes must be specific named establishments (e.g. "Pasticceria Marchesi", "Caffè Greco"), not chains and not "a local restaurant".
- Avoid excessive cross-city travel within the same day.
- If must-go places are provided, integrate them naturally with named neighbors.
- Optimize for beautiful and coherent travel-map visualization.

Output plain text only. No markdown. One concise line per day.`;

export interface DraftInput {
  destination: string;
  days: number;
  mustGoPlaces?: string;
  notes?: string;
  language?: string;
}

export async function draftItinerary(input: DraftInput, logger: Logger): Promise<string> {
  const lang = input.language ?? "en";
  const langInstruction = LANGUAGE_INSTRUCTIONS[lang] ?? LANGUAGE_INSTRUCTIONS.en;
  const dayLabel = (DAY_LABELS[lang] ?? DAY_LABELS.en)(1);

  const mustGoLine = input.mustGoPlaces?.trim()
    ? `\nMust include these places naturally: ${input.mustGoPlaces.trim()}`
    : "";

  // Travel notes / special requests strongly influence pacing, activity
  // selection, recommendations, and overall tone of the draft. Examples:
  // "traveling with 2 kids", "elderly-friendly", "love hidden gems",
  // "avoid packed schedules", "photography spots", "nightlife focus".
  const notesLine = input.notes?.trim()
    ? `\nTRAVEL NOTES / SPECIAL REQUESTS (let these strongly shape pacing, activity types, place selection, and tone): ${input.notes.trim()}`
    : "";

  const userPrompt = `Destination: ${input.destination}\nDays: ${input.days}${mustGoLine}${notesLine}\n\n${langInstruction} Use day labels styled like "${dayLabel}". You MUST output exactly ${input.days} day line(s), one per day, in order from day 1 to day ${input.days}. Do not skip or merge days.`;

  // Primary model: gpt-5.1 with reasoning_effort=minimal so the reasoning
  // tokens don't eat the output budget (gpt-5 without this setting consumed
  // the entire max_completion_tokens on internal thinking and returned empty
  // output). Fall back to gpt-4o-mini if gpt-5.1 fails or returns empty.
  const tryModels = ["gpt-5.1", "gpt-4o-mini"] as const;
  let raw = "";
  let usedModel = "";
  let lastErr: unknown = null;
  for (const model of tryModels) {
    try {
      const isGpt5Family = model.startsWith("gpt-5");
      // gpt-5 family rejects custom `temperature` (only the default 1 is
      // allowed); gpt-4o-mini accepts custom values.
      const supportsTemperature = !isGpt5Family;
      // Reasoning models consume tokens on internal thinking; give them
      // generous headroom on top of the output budget so they don't run dry
      // mid-itinerary. Non-reasoning models keep the tighter budget.
      const baseBudget = Math.max(600, 200 + input.days * 150);
      const completion = await openai.chat.completions.create({
        model,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
        ...(supportsTemperature ? { temperature: 0.6 } : {}),
        // Keep gpt-5.1 reasoning lightweight — this task is structured
        // generation, not deep planning, and minimal effort returns in a
        // few seconds with plenty of room left in the token budget.
        ...(isGpt5Family ? { reasoning_effort: "minimal" as const } : {}),
        max_completion_tokens: isGpt5Family ? baseBudget + 2000 : baseBudget,
      });
      raw = completion.choices[0]?.message?.content ?? "";
      usedModel = model;
      if (raw.trim()) break;
      // Treat an empty completion as a soft failure so it's visible in logs
      // instead of silently advancing to the next model.
      logger.warn({ model }, "draft-itinerary: model returned empty completion, trying fallback");
    } catch (err) {
      lastErr = err;
      logger.warn({ err, model }, "draft-itinerary: model call failed, trying fallback");
    }
  }
  if (!raw && lastErr) throw lastErr;

  // Defensive cleanup: strip code fences, markdown bullets, headings, and
  // collapse blank lines; cap final length so a runaway completion can't
  // balloon the editor textarea.
  const cleaned = raw
    .replace(/^\s*```[a-z]*\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .split("\n")
    .map((line) => line.replace(/^\s*[-*•]\s+/, "").replace(/^\s*#+\s*/, ""))
    .filter((line) => line.trim().length > 0)
    .join("\n")
    .trim();

  const MAX_DRAFT_CHARS = 2000;
  const text = cleaned.length > MAX_DRAFT_CHARS ? cleaned.slice(0, MAX_DRAFT_CHARS) : cleaned;

  if (!text) {
    logger.warn({ input }, "draft-itinerary: empty completion");
    throw new Error("Empty draft");
  }
  logger.info({ model: usedModel, chars: text.length }, "draft-itinerary: produced");
  return text;
}
