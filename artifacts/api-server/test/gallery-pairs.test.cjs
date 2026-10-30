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
const { galleryPair, selectGalleryPairs, listGalleryPairs, originalImageUrl } = context.exports;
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

test("homepage takes eight latest-ranked pairs while full gallery preserves earlier rounds", () => {
  const earlier = Array.from({ length: 7 }, (_, i) => ({ id: `old-${i}`, origin: "x", objectPath: "/bucket/old.png",
    evidence: { galleryPair: pair(i + 1) } }));
  const latest = Array.from({ length: 8 }, (_, i) => ({ id: `new-${i}`, origin: "x", objectPath: "/bucket/new.png",
    evidence: { galleryPair: { ...pair(i + 1), selectedAt: "2026-10-30T23:40:00.000Z" } } }));
  const all = listGalleryPairs([...earlier, ...latest.toReversed(), latest[0]]);
  assert.equal(all.length, 15);
  assert.deepEqual(Array.from(selectGalleryPairs(all), (row) => row.id), latest.map((row) => row.id));
  assert.deepEqual(Array.from(all.slice(8), (row) => row.id), earlier.map((row) => row.id));
  assert.equal(galleryPair({ galleryPair: { ...pair(1), selectedAt: "not-a-date" } }), null);
});

test("a partially successful new round retains older approved maps instead of failed images", () => {
  const rows = Array.from({ length: 7 }, (_, i) => ({ id: `old-${i}`, origin: "x", objectPath: "/bucket/old.png",
    evidence: { galleryPair: pair(i + 1) } }));
  rows.push({ id: "new", origin: "x", objectPath: "/bucket/new.png",
    evidence: { galleryPair: { ...pair(3), selectedAt: "2026-10-30T23:40:00.000Z" } } });
  const selected = selectGalleryPairs(rows);
  assert.equal(selected.length, 8);
  assert.equal(selected[0].id, "new");
  assert.equal(listGalleryPairs(rows).length, 8);
});
