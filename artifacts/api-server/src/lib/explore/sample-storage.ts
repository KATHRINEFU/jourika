import { objectStorageClient } from "../objectStorage";

function sampleFile(objectPath: string) {
  const match = /^\/([^/]+)\/(.+)$/.exec(objectPath);
  if (!match) throw new Error("Invalid sample storage path");
  return objectStorageClient.bucket(match[1]).file(match[2]);
}

export function sampleObjectPath(id: string): string {
  const dir = process.env.PRIVATE_OBJECT_DIR;
  if (!dir) throw new Error("Explore sample storage has not been configured.");
  return `${dir.replace(/\/$/, "")}/explore/${id}.png`;
}

export async function storeSample(id: string, image: Buffer): Promise<string> {
  const path = sampleObjectPath(id);
  await sampleFile(path).save(image, {
    resumable: false,
    metadata: { contentType: "image/png", cacheControl: "public, max-age=86400" },
  });
  return path;
}

export function getSampleFile(path: string) {
  return sampleFile(path);
}
