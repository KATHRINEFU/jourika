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
  stops: z.array(StopSchema),
});

const SYSTEM_PROMPT = `You are a travel itinerary parser. Given a free-form trip itinerary in English or Chinese, do TWO things:

(A) Invent a short, evocative TRIP TITLE (2-6 words) that captures the trip's essence — pulling from the most prominent destination(s) and/or the trip's theme. The title is shown next to the user's chosen art style as the picture's display name (e.g. "Bay Area Adventure", "3 Days in Tokyo", "California Coast Trip", "Wine Country Weekend", "Tokyo & Kyoto Sampler"). Match the language of the itinerary — if the itinerary is in Chinese, return a Chinese title (e.g. "湾区三日游"). Title Case for English; do not add quote marks. If the itinerary is empty/unparseable, return an empty string.

(B) Extract every distinct geographic location the traveler will visit, sleep at, or transit through. For each location, return:
- "day": which day number it appears on (1-indexed). Use 0 if no day is mentioned.
- "raw": the exact substring as it appears in the user's text.
- "canonical": a fully-qualified, geocoder-ready name. ALWAYS include city, state/region, and country. Example: "Pier 39, San Francisco, CA, USA" or "Senso-ji Temple, Asakusa, Tokyo, Japan".
- "kind": one of "airport" | "hotel" | "landmark" | "neighborhood" | "natural" | "restaurant" | "transit" | "region".

Rules:
- Resolve abbreviations (SFO -> San Francisco International Airport).
- Skip generic verbs/activities ("dinner", "shopping", "rest").
- Preserve original order. Same place visited multiple days = multiple entries.
- If the itinerary is in Chinese, still output canonical names with Western romanization plus the local script when helpful, e.g. "Senso-ji Temple (浅草寺), Tokyo, Japan".
- Return strict JSON: {"title":"...","stops":[...]}`;

export interface ExtractResult {
  title: string | null;
  stops: ExtractedStop[];
}

const EMPTY_RESULT: ExtractResult = { title: null, stops: [] };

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
            required: ["title", "stops"],
            properties: {
              title: {
                type: "string",
                description: "Short evocative trip title (2-6 words) in the itinerary's language; empty string if not derivable.",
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
    const cleanTitle = validated.data.title.trim().slice(0, MAX_TITLE_LEN);
    return {
      title: cleanTitle.length > 0 ? cleanTitle : null,
      stops: validated.data.stops,
    };
  } catch (err) {
    logger.warn({ err }, "extract-places: extraction failed");
    return EMPTY_RESULT;
  }
}
