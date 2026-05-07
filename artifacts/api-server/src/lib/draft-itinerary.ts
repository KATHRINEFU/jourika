import { openai } from "@workspace/integrations-openai-ai-server";
import type { Logger } from "pino";

const LANGUAGE_INSTRUCTIONS: Record<string, string> = {
  en: "Write the itinerary in English.",
  zh: "Write the itinerary in Simplified Chinese (中文).",
  es: "Write the itinerary in Spanish (Español).",
  fr: "Write the itinerary in French (Français).",
  de: "Write the itinerary in German (Deutsch).",
  ja: "Write the itinerary in Japanese (日本語).",
  ko: "Write the itinerary in Korean (한국어).",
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

const SYSTEM_PROMPT = `You are an enthusiastic travel planner. Given a destination, a number of days, and optional must-go places, draft a concise but evocative day-by-day itinerary that a traveler could realistically follow.

Rules:
- Output PLAIN TEXT only — no markdown, no bullets, no JSON.
- Use one block per day. Each day starts with the localized label (e.g. "Day 1:" or "第1天：") followed by 2-4 stops on the same line OR on a short following line, separated by commas or arrows. Keep each day to 1-3 short sentences.
- Mention real, named places (neighborhoods, landmarks, restaurants, viewpoints). Skip vague verbs like "explore" or "shopping".
- If the user supplied must-go places, weave them in naturally on appropriate days.
- Keep the tone friendly but compact (this gets fed into an image generator). Total length: 60-180 words.
- Do NOT add headings, intros, outros, or sign-offs. Just the day-by-day text.`;

export interface DraftInput {
  destination: string;
  days: number;
  mustGoPlaces?: string;
  language?: string;
}

export async function draftItinerary(input: DraftInput, logger: Logger): Promise<string> {
  const lang = input.language ?? "en";
  const langInstruction = LANGUAGE_INSTRUCTIONS[lang] ?? LANGUAGE_INSTRUCTIONS.en;
  const dayLabel = (DAY_LABELS[lang] ?? DAY_LABELS.en)(1);

  const mustGoLine = input.mustGoPlaces?.trim()
    ? `\nMust include these places naturally: ${input.mustGoPlaces.trim()}`
    : "";

  const userPrompt = `Destination: ${input.destination}\nDays: ${input.days}${mustGoLine}\n\n${langInstruction} Use day labels styled like "${dayLabel}".`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.7,
    max_tokens: 600,
  });

  const raw = completion.choices[0]?.message?.content ?? "";
  // Defensive cleanup: the model occasionally adds a leading "Sure!" intro,
  // markdown bullets, or trailing sign-offs despite the system prompt. Strip
  // markdown bullets/list markers, collapse excessive blank lines, and cap
  // total length so a runaway completion can't balloon the editor textarea.
  const cleaned = raw
    .replace(/^\s*```[a-z]*\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .split("\n")
    .map((line) => line.replace(/^\s*[-*•]\s+/, "").replace(/^\s*#+\s*/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const MAX_DRAFT_CHARS = 4000;
  const text = cleaned.length > MAX_DRAFT_CHARS ? cleaned.slice(0, MAX_DRAFT_CHARS) : cleaned;

  if (!text) {
    logger.warn({ input }, "draft-itinerary: empty completion");
    throw new Error("Empty draft");
  }
  return text;
}
