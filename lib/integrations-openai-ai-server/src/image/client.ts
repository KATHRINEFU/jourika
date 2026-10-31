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
 * user-provided `OPENAI_API_KEY` is present we call OpenAI directly with
 * `gpt-image-2` via the Images endpoint; otherwise we fall back to the
 * Replit AI Integrations proxy with `gpt-image-1`, since the proxy does
 * not allowlist gpt-image-2.
 */
const useDirectOpenAI = Boolean(process.env.OPENAI_API_KEY);
const imageClient = useDirectOpenAI
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : openai;
const directImageModel = "gpt-image-2";
const proxyImageModel = "gpt-image-1";
const imageModel = useDirectOpenAI ? directImageModel : proxyImageModel;

export type ImageSize = "1024x1024" | "1152x1536" | "1536x1152";
export type ImageQuality = "low" | "medium" | "high" | "auto";

export async function generateImageBuffer(
  prompt: string,
  size: ImageSize = "1024x1024",
  quality: ImageQuality = "medium",
  options?: { maxRetries?: number; timeout?: number; referenceImage?: { bytes: Buffer; mime: string } }
): Promise<Buffer> {
  // Default `quality` is "medium" — the model's `auto` setting biases toward
  // "high", which makes a single image take 100–250 s on gpt-image-2.
  // "medium" typically returns in 30–60 s with only modest detail loss for
  // poster-style illustrations like ours; "low" is ~5× faster than "high".
  if (!["1024x1024", "1152x1536", "1536x1152"].includes(size)) {
    throw new Error("Only 1:1, 3:4, and 4:3 image sizes are supported.");
  }
  if (!useDirectOpenAI && size !== "1024x1024") {
    throw new Error("3:4 and 4:3 generation requires the direct GPT Image 2 connection.");
  }
  const { referenceImage, ...requestOptions } = options ?? {};
  const parameters = {
    model: imageModel,
    prompt,
    // GPT Image 2 accepts custom dimensions; this SDK predates those sizes.
    size: size as OpenAI.Images.ImageGenerateParams["size"],
    quality,
  };
  const response = referenceImage
    ? await imageClient.images.edit({
        ...parameters,
        size: size as OpenAI.Images.ImageEditParams["size"],
        image: await toFile(referenceImage.bytes, "style-reference", { type: referenceImage.mime }),
      }, requestOptions)
    : await imageClient.images.generate(parameters, requestOptions);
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
