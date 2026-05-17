import type { Logger } from "pino";
import { openai } from "@workspace/integrations-openai-ai-server";

export interface ValidateResult {
  valid: boolean;
  displayName?: string;
  reason?: "not_found" | "service_unavailable";
}

const SYSTEM_PROMPT = `You decide whether a short user-supplied string names a real place on Earth that a traveler could visit.

Accept (answer "yes") any real, travelable geographic place at any scale, including:
- continents, countries, regions, provinces, states (e.g. "美东", "内蒙", "Scandinavia", "the Balkans")
- cities, towns, neighborhoods, districts
- national parks, mountains, lakes, rivers, islands, beaches, deserts
- famous landmarks, historic sites, or tourist attractions
- colloquial / informal / abbreviated names ("yellowstone", "the Bay Area", "SoCal", "江南")
- names in any language or script (English, Chinese, Japanese, etc.)

Reject (answer "no") only when the string is:
- gibberish, random characters, or clearly not a place
- a non-geographic concept (a person, a brand, a generic verb, a feeling)
- fictional places that don't exist on Earth (e.g. "Hogwarts", "Narnia")
- something so vague it could not anchor a trip ("somewhere nice", "anywhere")

Respond with strict JSON only: {"valid": true|false}. No prose, no explanations.`;

/**
 * Validate that a destination string corresponds to a real place a traveler
 * could go to. Uses a small LLM (gpt-4o-mini) so the check is tolerant of
 * informal names, abbreviations, and non-English input — which the geocoder
 * struggles with (e.g. "yellowstone" vs "Yellowstone National Park",
 * "内蒙" vs "内蒙古", "美东" as a regional concept).
 *
 * On model/network failure we return `service_unavailable` and the caller
 * lets the user proceed rather than blocking on a transient outage.
 */
export async function validateDestination(
  raw: string,
  logger: Logger
): Promise<ValidateResult> {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: false, reason: "not_found" };

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: trimmed },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "destination_check",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["valid"],
            properties: {
              valid: { type: "boolean" },
            },
          },
        },
      },
      temperature: 0,
      max_completion_tokens: 20,
    });

    const content = completion.choices[0]?.message?.content ?? "";
    let parsed: { valid?: unknown };
    try {
      parsed = JSON.parse(content);
    } catch {
      logger.warn({ content }, "validateDestination: invalid JSON from model");
      return { valid: true, reason: "service_unavailable" };
    }

    if (typeof parsed.valid !== "boolean") {
      logger.warn({ parsed }, "validateDestination: missing boolean");
      return { valid: true, reason: "service_unavailable" };
    }

    return parsed.valid
      ? { valid: true, displayName: trimmed }
      : { valid: false, reason: "not_found" };
  } catch (err) {
    logger.warn({ err }, "validateDestination: model call failed");
    return { valid: true, reason: "service_unavailable" };
  }
}
