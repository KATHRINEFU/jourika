const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

function imageClient() {
  const calls = [];
  class OpenAI {
    constructor() {
      this.images = Object.fromEntries(["generate", "edit"].map((method) => [method, async (body, options) => {
        calls.push({ method, body, options });
        return { data: [{ b64_json: Buffer.from("map-image").toString("base64") }] };
      }]));
    }
  }
  const filename = path.resolve(__dirname, "../../../lib/integrations-openai-ai-server/src/image/client.ts");
  const js = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const context = {
    exports: {},
    process: { env: { AI_INTEGRATIONS_OPENAI_BASE_URL: "https://example.test", AI_INTEGRATIONS_OPENAI_API_KEY: "test", OPENAI_API_KEY: "test" } },
    require: (name) => name === "openai"
      ? { __esModule: true, default: OpenAI, toFile: async (bytes, name, options) => ({ bytes, name, ...options }) }
      : require(name),
  };
  vm.runInNewContext(js, context, { filename });
  return { calls, generate: context.exports.generateImageBuffer };
}

test("source-guided gallery rendering makes exactly one image edit with native dimensions and no retries", async () => {
  const client = imageClient();
  const bytes = Buffer.from("original-artwork");
  const result = await client.generate("Replace subject with itinerary, preserve the material", "1152x1536", "medium",
    { referenceImage: { bytes, mime: "image/jpeg" }, timeout: 300000, maxRetries: 0 });
  assert.equal(result.toString(), "map-image");
  assert.equal(client.calls.length, 1);
  const call = client.calls[0];
  assert.equal(call.method, "edit");
  assert.equal(call.body.model, "gpt-image-2.6-sunburst");
  assert.equal(call.body.size, "1152x1536");
  assert.equal(call.body.quality, "medium");
  assert.equal(call.body.image.bytes, bytes);
  assert.equal(call.body.image.type, "image/jpeg");
  assert.equal(call.options.maxRetries, 0);
  assert.equal(call.options.timeout, 300000);
  assert.equal("referenceImage" in call.options, false);
});

test("ordinary text-to-image requests keep using the existing generation endpoint", async () => {
  const client = imageClient();
  await client.generate("Itinerary map", "1536x1152", "medium", { maxRetries: 0 });
  assert.equal(client.calls.length, 1);
  assert.equal(client.calls[0].method, "generate");
  assert.equal(client.calls[0].body.size, "1536x1152");
});

test("only the three supported ratios reach the image provider", async () => {
  const client = imageClient();
  for (const size of ["1024x1024", "1152x1536", "1536x1152"]) {
    await client.generate("Itinerary map", size);
  }
  for (const size of ["1536x1024", "1024x1536", "864x1536", "auto"]) {
    await assert.rejects(client.generate("Itinerary map", size), /Only 1:1, 3:4, and 4:3/);
  }
  assert.equal(client.calls.length, 3);
});
