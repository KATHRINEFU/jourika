import { PassThrough, Readable } from "node:stream";
import type { ReadableStream as WebReadableStream } from "node:stream/web";
import { r2Request } from "../r2";

/**
 * Explore sample images live in Cloudflare R2. Object paths are stored in the
 * database as `/<bucket>/<key>`.
 *
 * `SampleFile` mirrors the small slice of the @google-cloud/storage `File`
 * API the Explore code uses: exists, getMetadata, download, save,
 * createReadStream.
 */
export interface SampleMetadata {
  contentType?: string;
  cacheControl?: string;
  size?: number;
}

export class SampleFile {
  constructor(readonly bucket: string, readonly key: string) {}

  private async head(): Promise<Response> {
    const res = await r2Request("HEAD", this.bucket, this.key);
    if (res.status !== 200 && res.status !== 404) {
      throw new Error(`R2 HEAD ${this.key} failed (${res.status})`);
    }
    return res;
  }

  async exists(): Promise<[boolean]> {
    return [(await this.head()).status === 200];
  }

  async getMetadata(): Promise<[SampleMetadata]> {
    const res = await this.head();
    if (res.status === 404) throw new Error(`R2 object not found: ${this.key}`);
    const size = res.headers.get("content-length");
    return [{
      contentType: res.headers.get("content-type") ?? undefined,
      cacheControl: res.headers.get("cache-control") ?? undefined,
      size: size ? Number(size) : undefined,
    }];
  }

  async download(): Promise<[Buffer]> {
    const res = await r2Request("GET", this.bucket, this.key, { timeoutMs: 120_000 });
    if (!res.ok) throw new Error(`R2 GET ${this.key} failed (${res.status})`);
    return [Buffer.from(await res.arrayBuffer())];
  }

  async save(
    data: Buffer | Uint8Array,
    options?: { resumable?: boolean; metadata?: { contentType?: string; cacheControl?: string } },
  ): Promise<void> {
    const headers: Record<string, string> = {};
    if (options?.metadata?.contentType) headers["Content-Type"] = options.metadata.contentType;
    if (options?.metadata?.cacheControl) headers["Cache-Control"] = options.metadata.cacheControl;
    const res = await r2Request("PUT", this.bucket, this.key, {
      body: new Uint8Array(data), headers, timeoutMs: 120_000,
    });
    if (!res.ok) throw new Error(`R2 PUT ${this.key} failed (${res.status}): ${await res.text().catch(() => "")}`);
  }

  createReadStream(): PassThrough {
    const out = new PassThrough();
    r2Request("GET", this.bucket, this.key, { timeoutMs: 120_000 }).then((res) => {
      if (!res.ok || !res.body) {
        out.destroy(new Error(`R2 GET ${this.key} failed (${res.status})`));
        return;
      }
      const body = Readable.fromWeb(res.body as unknown as WebReadableStream);
      body.on("error", (err) => out.destroy(err));
      body.pipe(out);
    }, (err) => out.destroy(err));
    return out;
  }
}

function sampleFile(objectPath: string): SampleFile {
  const match = /^\/([^/]+)\/(.+)$/.exec(objectPath);
  if (!match) throw new Error("Invalid sample storage path");
  return new SampleFile(match[1], match[2]);
}

export function sampleObjectPath(id: string): string {
  const bucket = process.env.R2_BUCKET;
  if (!bucket) throw new Error("Explore sample storage has not been configured (set R2_BUCKET).");
  return `/${bucket}/explore/${id}.png`;
}

export async function storeSample(id: string, image: Buffer): Promise<string> {
  const path = sampleObjectPath(id);
  await sampleFile(path).save(image, {
    resumable: false,
    metadata: { contentType: "image/png", cacheControl: "public, max-age=86400" },
  });
  return path;
}

export function getSampleFile(path: string): SampleFile {
  return sampleFile(path);
}
