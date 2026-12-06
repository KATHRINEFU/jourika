/** OpenAI connection settings: your own `OPENAI_API_KEY` against api.openai.com. */
export function openaiClientOptions(): { apiKey: string } {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY must be set.");
  }
  return { apiKey };
}
