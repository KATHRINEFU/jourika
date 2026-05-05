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
 * user-provided `OPENAI_API_KEY` is present we call OpenAI directly via the
 * Responses API + `image_generation` tool with `gpt-image-2-2026-04-21`
 * (streamed, so the connection stays alive past the 3-min `/v1/images/generations`
 * sync timeout). Otherwise we fall back to the Replit AI Integrations proxy
 * with `gpt-image-1` via the legacy Images endpoint, since the proxy does
 * not allowlist gpt-image-2 yet.
 */
const useDirectOpenAI = Boolean(process.env.OPENAI_API_KEY);
const imageClient = useDirectOpenAI
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : openai;
const directImageModel = "gpt-image-2-2026-04-21";
const proxyImageModel = "gpt-image-1";

export type ImageSize = "1024x1024" | "1536x1024" | "1024x1536" | "auto";

async function generateViaResponsesAPI(
  prompt: string,
  size: ImageSize
): Promise<Buffer> {
  const stream = await imageClient.responses.create({
    model: directImageModel,
    input: prompt,
    tools: [
      {
        type: "image_generation",
        size,
        quality: "high",
        output_format: "png",
        partial_images: 1,
      },
    ],
    stream: true,
  });

  let finalB64 = "";
  let lastPartialB64 = "";

  for await (const event of stream) {
    if (event.type === "response.image_generation_call.partial_image") {
      lastPartialB64 = event.partial_image_b64;
    } else if (event.type === "response.completed") {
      for (const item of event.response.output ?? []) {
        if (item.type === "image_generation_call" && item.result) {
          finalB64 = item.result;
        }
      }
    }
  }

  const base64 = finalB64 || lastPartialB64;
  if (!base64) {
    throw new Error(
      "Responses API stream completed without an image_generation_call result"
    );
  }
  return Buffer.from(base64, "base64");
}

async function generateViaImagesAPI(
  prompt: string,
  size: ImageSize
): Promise<Buffer> {
  const response = await imageClient.images.generate({
    model: proxyImageModel,
    prompt,
    size,
  });
  const base64 = (response.data ?? [])[0]?.b64_json ?? "";
  return Buffer.from(base64, "base64");
}

export async function generateImageBuffer(
  prompt: string,
  size: ImageSize = "1024x1024"
): Promise<Buffer> {
  if (useDirectOpenAI) {
    return generateViaResponsesAPI(prompt, size);
  }
  return generateViaImagesAPI(prompt, size);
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
    model: useDirectOpenAI ? directImageModel : proxyImageModel,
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
