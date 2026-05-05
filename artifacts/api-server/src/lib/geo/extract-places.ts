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
  stops: z.array(StopSchema),
});

const SYSTEM_PROMPT = `You are a travel itinerary parser. Given a free-form trip itinerary in English or Chinese, extract every distinct geographic location the traveler will visit, sleep at, or transit through.

For each location, return:
- "day": which day number it appears on (1-indexed). Use 0 if no day is mentioned.
- "raw": the exact substring as it appears in the user's text.
- "canonical": a fully-qualified, geocoder-ready name. ALWAYS include city, state/region, and country. Example: "Pier 39, San Francisco, CA, USA" or "Senso-ji Temple, Asakusa, Tokyo, Japan".
- "kind": one of "airport" | "hotel" | "landmark" | "neighborhood" | "natural" | "restaurant" | "transit" | "region".

Rules:
- Resolve abbreviations (SFO -> San Francisco International Airport).
- Skip generic verbs/activities ("dinner", "shopping", "rest").
- Preserve original order. Same place visited multiple days = multiple entries.
- If the itinerary is in Chinese, still output canonical names with Western romanization plus the local script when helpful, e.g. "Senso-ji Temple (浅草寺), Tokyo, Japan".
- Return strict JSON: {"stops":[...]}`;

export async function extractPlaces(
  itinerary: string,
  logger: Logger
): Promise<ExtractedStop[]> {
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
          name: "extracted_stops",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["stops"],
            properties: {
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
      return [];
    }

    return validated.data.stops;
  } catch (err) {
    logger.warn({ err }, "extract-places: extraction failed");
    return [];
  }
}
