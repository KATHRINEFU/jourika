import { openai } from "@workspace/integrations-openai-ai-server";
import { z } from "zod";
import type { Logger } from "pino";
import type { ExtractedStop } from "./types";

const StopSchema = z.object({
  day: z.number().int().min(0),
  raw: z.string().min(1),
  canonical: z.string().min(1),
  kind: z.enum([
    "airport",
    "hotel",
    "landmark",
    "neighborhood",
    "natural",
    "restaurant",
    "transit",
    "region",
  ]),
});

const ResponseSchema = z.object({
  title: z.string(),
  geographicTheme: z.string(),
  stops: z.array(StopSchema),
});

const SYSTEM_PROMPT = `You are a travel itinerary parser. Given a free-form trip itinerary in English or Chinese, do THREE things:

(A) Invent a short, evocative TRIP TITLE (2-6 words) that captures the trip's essence — pulling from the most prominent destination(s) and/or the trip's theme. The title is shown next to the user's chosen art style as the picture's display name (e.g. "Bay Area Adventure", "3 Days in Tokyo", "California Coast Trip", "Wine Country Weekend", "Tokyo & Kyoto Sampler"). Match the language of the itinerary — if the itinerary is in Chinese, return a Chinese title (e.g. "湾区三日游"). Title Case for English; do not add quote marks. If the itinerary is empty/unparseable, return an empty string.

(B) Describe the trip's GEOGRAPHIC THEME in one short English sentence (max 25 words) that explains the SHAPE of the trip and any defining natural feature it revolves around. This is used by an illustrator to frame the map. Examples:
- "Loop around Erhai Lake in Dali, Yunnan — the lake is the visual centerpiece."
- "Coastal drive south down California Highway 1 from San Francisco to Big Sur."
- "Multi-city rail journey across central Japan: Tokyo → Kyoto → Osaka."
- "Compact walking tour of central Paris focused on the Seine and the Left Bank."
- "Island-hopping in the Greek Cyclades centered on the Aegean Sea."
If the trip has no obvious shape or feature, return a brief region label like "Compact city trip in Lisbon." Always return ENGLISH for this field even if the itinerary is in Chinese, so the image model reads it reliably.

(C) Extract every distinct geographic location the traveler will visit, sleep at, or transit through. For each location, return:
- "day": which day number it appears on (1-indexed). Use 0 if no day is mentioned.
- "raw": the exact substring as it appears in the user's text.
- "canonical": a fully-qualified, geocoder-ready name. ALWAYS include city, state/region, and country. Example: "Pier 39, San Francisco, CA, USA" or "Senso-ji Temple, Asakusa, Tokyo, Japan".
- "kind": one of "airport" | "hotel" | "landmark" | "neighborhood" | "natural" | "restaurant" | "transit" | "region".

Rules:
- Resolve abbreviations (SFO -> San Francisco International Airport).
- Skip generic verbs/activities ("dinner", "shopping", "rest").
- Preserve original order. Same place visited multiple days = multiple entries.
- If the itinerary is in Chinese, still output canonical names with Western romanization plus the local script when helpful, e.g. "Senso-ji Temple (浅草寺), Tokyo, Japan".
- DISAMBIGUATE AMBIGUOUS NAMES USING THE FULL ITINERARY CONTEXT. Do NOT default to the most globally famous match. Specifically:
  * "古城" / "Old Town" alone is ambiguous. If the itinerary mentions 大理 / 双廊 / 喜洲 / 洱海 / 苍山, the 古城 is Dali Old Town (大理古城) — never Lijiang. If it mentions 丽江 / 束河 / 玉龙雪山, it's Lijiang Old Town. If it mentions 平遥, it's Pingyao. Read the WHOLE itinerary before choosing.
  * Restaurant / shop names without an explicit city should be located in the same city as the surrounding stops in the itinerary. If every other stop is in Dali, the restaurant is in Dali, not in Beijing or Lijiang — even if a famous chain with the same name exists elsewhere.
  * When stops include a clear natural anchor (a lake, bay, river, coast, mountain range, island), assume the trip is in the city/region of that anchor unless the itinerary explicitly says otherwise.
- Return strict JSON: {"title":"...","geographicTheme":"...","stops":[...]}`;

export interface ExtractResult {
  title: string | null;
  geographicTheme: string | null;
  stops: ExtractedStop[];
}

const EMPTY_RESULT: ExtractResult = { title: null, geographicTheme: null, stops: [] };

export async function extractPlaces(
  itinerary: string,
  logger: Logger
): Promise<ExtractResult> {
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: itinerary },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "extracted_trip",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["title", "geographicTheme", "stops"],
            properties: {
              title: {
                type: "string",
                description: "Short evocative trip title (2-6 words) in the itinerary's language; empty string if not derivable.",
              },
              geographicTheme: {
                type: "string",
                description: "One short English sentence (max 25 words) describing the trip's shape and any defining natural feature (lake/coast/river/mountain) the map should revolve around. Empty string if none.",
              },
              stops: {
                type: "array",
                items: {
                  type: "object",
                  additionalProperties: false,
                  required: ["day", "raw", "canonical", "kind"],
                  properties: {
                    day: { type: "integer", minimum: 0 },
                    raw: { type: "string", minLength: 1 },
                    canonical: { type: "string", minLength: 1 },
                    kind: {
                      type: "string",
                      enum: [
                        "airport",
                        "hotel",
                        "landmark",
                        "neighborhood",
                        "natural",
                        "restaurant",
                        "transit",
                        "region",
                      ],
                    },
                  },
                },
              },
            },
          },
        },
      },
      temperature: 0,
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(raw);
    const validated = ResponseSchema.safeParse(parsed);

    if (!validated.success) {
      logger.warn({ errors: validated.error.issues, raw }, "extract-places: schema validation failed");
      return EMPTY_RESULT;
    }

    // Clamp pathological model outputs so they never blow out card layouts
    // downstream. 2-6 words comfortably fit in 60 chars across all supported
    // languages.
    const MAX_TITLE_LEN = 60;
    const MAX_THEME_LEN = 240;
    const cleanTitle = validated.data.title.trim().slice(0, MAX_TITLE_LEN);
    const cleanTheme = validated.data.geographicTheme.trim().slice(0, MAX_THEME_LEN);
    return {
      title: cleanTitle.length > 0 ? cleanTitle : null,
      geographicTheme: cleanTheme.length > 0 ? cleanTheme : null,
      stops: validated.data.stops,
    };
  } catch (err) {
    logger.warn({ err }, "extract-places: extraction failed");
    return EMPTY_RESULT;
  }
}
