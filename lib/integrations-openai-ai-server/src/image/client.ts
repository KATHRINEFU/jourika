import fs from "node:fs";
import OpenAI, { toFile } from "openai";
import { Buffer } from "node:buffer";

if (!process.env.AI_INTEGRATIONS_OPENAI_BASE_URL) {
  throw new Error(
    "AI_INTEGRATIONS_OPENAI_BASE_URL must be set. Did you forget to provision the OpenAI AI integration?",
  );
}

if (!process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
  throw new Error(
    "AI_INTEGRATIONS_OPENAI_API_KEY must be set. Did you forget to provision the OpenAI AI integration?",
  );
}

/**
 * `openai` always points at the Replit AI Integrations proxy and is the
 * default client used by other parts of the codebase (e.g. the gpt-4o-mini
 * place extractor).
 */
export const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

/**
 * `imageClient` is used specifically for image generation. When a
 * user-provided `OPENAI_API_KEY` is present we call OpenAI directly (so the
 * call shows under the user's own organization/billing); otherwise we use
 * the Replit AI Integrations proxy.
 *
 * Model is `gpt-image-1` in both cases. We previously tried
 * `gpt-image-2-2026-04-21` here, but that model is a Responses-API-native
 * model that streams `partial_image` events — calling it through the
 * synchronous `/v1/images/generations` endpoint causes OpenAI to drop the
 * TLS connection at ~3 minutes (ECONNRESET) and also classifies the call
 * under "Responses and Chat Completions" in the OpenAI dashboard rather
 * than "Images". `gpt-image-1` is a genuine Images-API model: faster
 * (~60-90s), reliable, and correctly categorized.
 */
const useDirectOpenAI = Boolean(process.env.OPENAI_API_KEY);
const imageClient = useDirectOpenAI
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : openai;
const imageModel = "gpt-image-1";

export type ImageSize = "1024x1024" | "1536x1024" | "1024x1536" | "auto";

export async function generateImageBuffer(
  prompt: string,
  size: ImageSize = "1024x1024"
): Promise<Buffer> {
  const response = await imageClient.images.generate({
    model: imageModel,
    prompt,
    size,
  });
  const base64 = (response.data ?? [])[0]?.b64_json ?? "";
  return Buffer.from(base64, "base64");
}

export async function editImages(
  imageFiles: string[],
  prompt: string,
  outputPath?: string
): Promise<Buffer> {
  const images = await Promise.all(
    imageFiles.map((file) =>
      toFile(fs.createReadStream(file), file, {
        type: "image/png",
      })
    )
  );

  const response = await imageClient.images.edit({
    model: imageModel,
    image: images,
    prompt,
  });

  const imageBase64 = (response.data ?? [])[0]?.b64_json ?? "";
  const imageBytes = Buffer.from(imageBase64, "base64");

  if (outputPath) {
    fs.writeFileSync(outputPath, imageBytes);
  }

  return imageBytes;
}
