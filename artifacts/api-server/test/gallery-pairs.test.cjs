const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const { createRequire } = require("node:module");
const apiRequire = createRequire(path.resolve(__dirname, "../package.json"));
const filename = path.resolve(__dirname, "../src/lib/explore/gallery-pairs.ts");
const js = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const context = { exports: {}, require: apiRequire };
vm.runInNewContext(js, context, { filename });
const { galleryPair, selectGalleryPairs, originalImageUrl } = context.exports;
const pair = (position) => ({ version: 1, position, originalObjectPath: "/bucket/source.jpg",
  originalPhotoUrl: "https://pbs.twimg.com/media/example.jpg", adaptationNotes: "Subject replaced, material preserved." });

test("gallery excludes legacy, draft-only and non-X samples; caps at eight in curated order", () => {
  const valid = Array.from({ length: 8 }, (_, i) => ({ id: String(i + 1), origin: "x", objectPath: "/bucket/map.png",
    evidence: { galleryPair: pair(i + 1) } }));
  const result = selectGalleryPairs([
    { origin: "curated", objectPath: "/bucket/map.png", evidence: { galleryPair: pair(1) } },
    { origin: "x", objectPath: "/bucket/legacy.png", evidence: null },
    { origin: "x", objectPath: null, evidence: { galleryPair: pair(2) } },
    ...valid.toReversed(), valid[0],
  ]);
  assert.equal(result.length, 8);
  assert.equal(result[0].id, "1");
  assert.ok(result.every((row) => row.origin === "x" && row.objectPath && galleryPair(row.evidence)));
});

test("pair metadata is explicit and original URL revisions never expose storage paths", () => {
  assert.equal(galleryPair({ galleryPair: { position: 1 } }), null);
  assert.equal(galleryPair({ galleryPair: pair(9) }), null);
  assert.equal(galleryPair({ galleryPair: pair(1) }).position, 1);
  const first = originalImageUrl("style/a", "/private/source-a.jpg");
  assert.match(first, /^\/api\/explore\/styles\/style%2Fa\/original-image\?v=[a-f0-9]{12}$/);
  assert.ok(!first.includes("private"));
  assert.notEqual(first, originalImageUrl("style/a", "/private/source-b.jpg"));
});
