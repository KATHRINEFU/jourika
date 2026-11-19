const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const root = path.resolve(__dirname, "../..");
const from = (relative) => createRequire(path.join(root, relative, "package.json"));
const apiRequire = from("artifacts/api-server");
const mobileRequire = from("artifacts/mobile");
const expoRequire = createRequire(mobileRequire.resolve("expo/package.json"));
const cliRequire = createRequire(mobileRequire.resolve("@expo/cli/package.json"));
const routerRequire = createRequire(mobileRequire.resolve("expo-router/package.json"));

test("shared API hooks and app providers resolve the same Query context", () => {
  const sharedRequire = from("lib/api-client-react");
  const webRequire = from("artifacts/travel-viz");
  assert.equal(mobileRequire.resolve("@tanstack/react-query"), sharedRequire.resolve("@tanstack/react-query"));
  assert.equal(webRequire.resolve("@tanstack/react-query"), sharedRequire.resolve("@tanstack/react-query"));
});

test("Expo Router decodes normal, repeated and malformed query parameters", () => {
  // query-string 7 needs the default export of the fixed ESM decoder.
  const query = routerRequire("query-string");
  const parsed = query.parse("destination=Kyoto%20%E4%BA%AC%E9%83%BD&day=1&day=2");
  assert.equal(parsed.destination, "Kyoto 京都");
  assert.deepEqual(parsed.day, ["1", "2"]);
  assert.equal(query.parse("value=%E0%A4%A").value, "%E0%A4%A");
  assert.equal(query.parse("value=" + "%".repeat(10_000)).value.length, 10_000);
  const original = { destination: "京都", style: "ink wash" };
  assert.deepEqual({ ...query.parse(query.stringify(original)) }, original);
});

test("Metro reads image dimensions from both buffers and file paths", async () => {
  // image-size 2 split the file API into a separate asynchronous entry point.
  const configRequire = createRequire(expoRequire.resolve("@expo/metro-config/package.json"));
  const expoMetroRequire = createRequire(configRequire.resolve("@expo/metro/package.json"));
  const metroRequire = createRequire(expoMetroRequire.resolve("metro/package.json"));
  const assets = metroRequire("./src/Assets.js");
  const filename = path.join(root, "artifacts/mobile/assets/images/icon.png");
  const dimensions = assets.getAssetSize("png", readFileSync(filename), filename);
  assert.ok(dimensions.width > 0);
  assert.ok(dimensions.height > 0);
  const data = await assets.getAssetData(filename, "assets/images/icon.png", [], null, "/assets");
  assert.equal(data.width, dimensions.width);
  assert.equal(data.height, dimensions.height);
  assert.deepEqual(data.scales, [1]);
  assert.throws(() => assets.getAssetSize("png", Buffer.alloc(0), filename), /empty/);
});

test("Expo CLI glob and minimatch retain sync and async matching", async () => {
  const { glob, globSync } = cliRequire("glob");
  const { minimatch } = cliRequire("minimatch");
  assert.equal(minimatch("src/index.ts", "**/*.{ts,tsx}"), true);
  assert.equal(minimatch("src/index.js", "**/*.{ts,tsx}"), false);
  assert.ok(globSync("*.json", { cwd: root }).includes("package.json"));
  assert.ok((await glob("*.json", { cwd: root })).includes("package.json"));
  await assert.rejects(
    glob("**/*", { cwd: root, signal: AbortSignal.abort() }),
    { name: "AbortError" },
  );
});

test("ngrok can still obtain a v4 UUID from its upgraded dependency", () => {
  const ngrokRequire = createRequire(mobileRequire.resolve("@expo/ngrok/package.json"));
  const { v4, validate } = ngrokRequire("uuid");
  assert.ok(validate(v4()));
  assert.equal(typeof mobileRequire("@expo/ngrok").connect, "function");
});

test("Nodemailer composes notification mail without connecting or sending", async () => {
  const mailer = apiRequire("nodemailer");
  const transport = mailer.createTransport({ streamTransport: true, buffer: true });
  try {
    const result = await transport.sendMail({
      from: "Jourika <no-reply@example.com>",
      to: "reader@example.com",
      subject: "Your map is ready",
      text: "Your Kyoto map is ready.",
      html: "<p>Your Kyoto map is ready.</p>",
    });
    assert.match(result.message.toString(), /Subject: Your map is ready/);
    assert.match(result.message.toString(), /Your Kyoto map is ready/);
  } finally {
    transport.close();
  }
});

test("generated Zod 4 validators accept valid input and reject invalid input", async () => {
  const schemas = await import(pathToFileURL(path.join(root, "lib/api-zod/src/generated/api.ts")).href);
  assert.equal(schemas.GetExploreStylesResponse.safeParse({ styles: [], status: "idle" }).success, false);
  assert.equal(schemas.HealthCheckResponse.safeParse({ status: "ok" }).success, true);
  assert.equal(schemas.HealthCheckResponse.safeParse({ status: 42 }).success, false);
});

test("regenerated API requests keep the method, URL, headers and JSON response contract", async () => {
  const client = await import(pathToFileURL(path.join(root, "lib/api-client-react/src/generated/api.ts")).href);
  const originalFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json" },
    });
  };
  try {
    const result = await client.deleteGeneration("test-map", { headers: new Headers({ "X-Test": "yes" }) });
    assert.equal(request.url, "/api/itinerary/history/test-map");
    assert.equal(request.options.method, "DELETE");
    assert.equal(new Headers(request.options.headers).get("X-Test"), "yes");
    assert.deepEqual(result, { success: true });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
