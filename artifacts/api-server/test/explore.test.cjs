const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const { createRequire } = require("node:module");
const apiRequire = createRequire(path.resolve(__dirname, "../package.json"));

function load(relative, imports, globals = {}) {
  const filename = path.resolve(__dirname, "../src/lib/explore", relative);
  const js = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const context = { exports: {}, require: (id) => imports[id] || apiRequire(id),
    process: { env: { OPENAI_API_KEY: "test-presence-only" } }, Date, setInterval, URLSearchParams,
    URL, Buffer, AbortSignal, ...globals };
  vm.runInNewContext(js, context, { filename });
  return context.exports;
}

function worker({ imageFails = false, noPrompts = false, searchFails = false, qualityFails = false, sameStyle = false,
  sameArtwork = false, similarToCatalogue = false,
  sourceFails = false, onPairReview, terminalWriteFailures = 0, beforeResearch, clock = Date } = {}) {
  const runs = [], styles = [], manualRuns = [], observations = [], claims = [];
  const table = (name) => Object.assign({ table: name }, Object.fromEntries([
    "day", "status", "startedAt", "discoveryRetries", "imageAttempts", "generated", "searchRequests", "xRequests",
    "analysisRequests", "postId", "id", "score", "discoveredAt", "origin", "objectPath", "adaptedPrompt", "evidence",
  ].map((key) => [key, key])));
  const runTable = table("runs"), styleTable = table("styles"), manualTable = table("manual"),
    observationTable = table("observations");
  const rows = (t) => t.table === "runs" ? runs : t.table === "manual" ? manualRuns
    : t.table === "observations" ? observations : styles;
  const drizzle = {
    eq: (key, value) => (row) => row[key] === value,
    lt: (key, value) => (row) => row[key] < value,
    gt: (key, value) => (row) => row[key] > value,
    isNotNull: (key) => (row) => row[key] != null,
    and: (...p) => (row) => p.every((fn) => fn(row)),
    or: (...p) => (row) => p.some((fn) => fn(row)),
    desc: (key) => key,
    sql: (text, key) => text.join("").includes("galleryPair")
      ? (row) => !!row.evidence?.galleryPair : (row) => row[key] + 1,
  };
  const db = {
    insert: (t) => ({
      values: (v) => ({
        onConflictDoNothing: () => ({
          returning: async () => {
            const data = rows(t);
            if (data.some((r) => t !== styleTable ? r.day === v.day : r.postId === v.postId)) return [];
            const row = { origin: "x", status: t !== styleTable ? "running" : "pending", imageAttempts: 0, discoveryRetries: 0,
              generated: 0, searchRequests: 0, xRequests: 0, analysisRequests: 0,
              startedAt: new Date(), discoveredAt: new Date(), ...v };
            data.push(row);
            return [row];
          },
        }),
      }),
    }),
    update: (t) => ({
      set: (changes) => ({
        where: (predicate) => {
          let updated;
          const apply = () => {
            if (updated) return updated;
            if (changes.finishedAt && terminalWriteFailures-- > 0) {
              throw Object.assign(new Error("terminating connection due to administrator command"), { code: "57P01" });
            }
            updated = rows(t).filter(predicate);
            for (const row of updated) {
              for (const [key, value] of Object.entries(changes)) row[key] = typeof value === "function" ? value(row) : value;
            }
            return updated;
          };
          return { then: (resolve, reject) => Promise.resolve().then(apply).then(resolve, reject), returning: async () => apply() };
        },
      }),
    }),
    select: () => ({
      from: (t) => {
        let predicate = () => true;
        const query = {
          where: (p) => { predicate = p; return query; },
          orderBy: () => query,
          limit: () => query,
          then: (resolve) => Promise.resolve(rows(t).filter(predicate)).then(resolve),
        };
        return query;
      },
    }),
  };
  let imageCalls = 0, sourceCalls = 0;
  const x = load("x-discovery.ts", {});
  const ranking = load("trend-ranking.ts", {});
  const gallery = load("gallery-pairs.ts", {});
  const source = { bytes: Buffer.from("original source artwork"), mime: "image/png",
    originalObjectPath: "/test/source.png", originalPhotoUrl: "https://pbs.twimg.com/media/source.png" };
  const publication = { ...load("gallery-publication.ts", {
    "./gallery-pairs": gallery, "./visual-review": {}, "./sample-storage": {},
  }), prepareGallerySource: async (_candidate, hash) => {
    assert.match(hash, /^reviewed-source-hash(?:-\d+)?$/);
    if (sourceFails) throw new Error("Source artwork changed since visual review.");
    return source;
  } };
  const visual = { ADVISORY_MAP_CHECKS: ["dailyRoutesClear", "geographyPlausible", "distinctFromCatalogue"], passesMapQuality: (q) => q.pass, reviewGeneratedMap: async (_image, _prompt, _catalogue, original) => {
    assert.equal(original, source, "Map QA must compare the actual original artwork");
    await onPairReview?.(styles);
    return { pass: !qualityFails, distinctFromCatalogue: !similarToCatalogue };
  } };
  const budget = { RESEARCH_LIMITS: {
    imageAttempts: 3, searchRequests: 2, totalXRequests: 12, analysisCalls: 28,
  }, reserveResearchCall: async (_day, kind) => { claims.push(kind); },
  ResearchBudgetError: class ResearchBudgetError extends Error {} };
  const storage = { storeSample: async (id) => `/test/${id}.png`,
    getSampleFile: () => ({ download: async () => [Buffer.from("existing saved map")] }) };
  const recovery = load("run-recovery.ts", { "node:timers/promises": { setTimeout: async () => {} } });
  const refresh = load("refresh.ts", {
    "./gallery-pairs": gallery,
    "./gallery-publication": publication,
    "./run-recovery": recovery,
    "./sample-image-url": load("sample-image-url.ts", {}),
    "node:crypto": { randomUUID: () => `sample-${styles.length}` },
    "@workspace/db": { db, exploreRunsTable: runTable, exploreStylesTable: styleTable, exploreManualRunsTable: manualTable },
    "drizzle-orm": drizzle,
    "./validation-diagnostics": load("validation-diagnostics.ts", {}),
    "@workspace/integrations-openai-ai-server/image": { generateImageBuffer: async (_p, _s, _q, options) => {
      imageCalls++; assert.equal(options.maxRetries, 0);
      assert.equal(options.referenceImage, source);
      if (imageFails) throw new Error("Generation failed");
      return Buffer.from("test image bytes, never stored in a real feed");
    } },
    "@workspace/integrations-openai-ai-server/batch": { batchProcess: async (items, fn) => {
      for (const item of items) await fn(item);
    } },
    "../logger": { logger: { info() {}, warn() {}, error() {} } },
    "./adapt-prompt": { SAMPLE_ITINERARY: "Example", SAMPLE_LAYOUT: "North up",
      adaptPrompt: async (_sources, _visual, _beforeRequest, onReject, _onRepair, options) => {
        assert.equal(options.sourceReferenceAvailable, true);
        if (noPrompts) { onReject?.("model_marked_unusable"); return null; }
        return { title: "Style", description: "Style description", sourceId: "reply",
          originalPrompt: "Published prompt", adaptedPrompt: "Map prompt", adaptationNotes: "Source treatment, map subject." };
      },
    },
    "./x-discovery": { ...x, discoverCandidates: async () => {
      if (searchFails) throw new x.XAccessError(403, "client-not-enrolled");
      return Array.from({ length: 20 }, (_, i) => ({ post: { id: `${i}`, public_metrics: {} }, author: "creator", score: 20 - i }));
    }, promptSources: async () => { sourceCalls++; return []; } },
    "./sample-storage": storage,
    "./research": {
      collectStyleResearch: async () => {
        await beforeResearch?.(runs);
        if (searchFails) throw new x.XAccessError(403, "client-not-enrolled");
        return { published: [], eligible: Array.from({ length: 8 }, (_, i) => ({
          candidate: { post: { id: `${i}`, public_metrics: {} }, author: "creator", score: 20 - i,
            imageUrl: `https://pbs.twimg.com/media/${i}.png` },
          observation: { postId: `${i}`, promptAvailable: false,
            imageHash: sameArtwork ? "reviewed-source-hash" : `reviewed-source-hash-${i}` },
          evidence: { styleKey: sameStyle ? "same-style" : `style-${i}`, score: 20 - i },
        })) };
      },
      storeObservation: async () => {},
      readObservations: async () => [],
    },
    "./trend-ranking": ranking,
    "./research-budget": budget,
    "./visual-review": visual,
  }, { Date: clock });
  const savedPair = load("recover-gallery-pair.ts", {
    "@workspace/db": { db, exploreStylesTable: styleTable, exploreObservationsTable: observationTable, exploreRunsTable: runTable },
    "drizzle-orm": drizzle, "./gallery-pairs": gallery, "./gallery-publication": publication,
    "./run-recovery": recovery, "./research-budget": budget, "./sample-storage": storage, "./visual-review": visual,
    "./x-discovery": { lookupReviewCandidates: async (ids, before) => {
      await before();
      return [{ post: { id: ids[0], author_id: "creator-id" }, author: "creator" }];
    } },
  });
  return { refresh, savedPair, runs, styles, manualRuns, observations, claims,
    get imageCalls() { return imageCalls; }, get sourceCalls() { return sourceCalls; } };
}

test("hard limit: three image attempts; concurrent daily claims do not duplicate paid calls", async () => {
  const w = worker();
  await Promise.all([w.refresh.refreshExplore(true), w.refresh.refreshExplore(true)]);
  assert.equal(w.runs.length, 1);
  assert.equal(w.imageCalls, 3);
  assert.equal(w.styles.filter((s) => s.status === "ready").length, 3);
  assert.equal(await w.refresh.refreshExplore(true, true), "already-attempted");
  assert.equal(w.imageCalls, 3);
});

test("daily samples publish complete pairs into the public feed without a second QA call", async () => {
  const w = worker();
  await w.refresh.refreshExplore(true);
  const feed = await w.refresh.getExploreFeed();
  assert.equal(feed.styles.length, 3);
  assert.equal(new Set(feed.styles.map((style) => style.evidence.galleryPair.selectedAt)).size, 1,
    "A refresh is one ranked round, so later completions must not overtake better-ranked candidates");
  assert.equal(w.claims.filter((kind) => kind === "analysis").length, 3, "one combined map/pair review per image");
  for (const style of feed.styles) {
    assert.match(style.imageUrl, /\/image/);
    assert.match(style.originalImageUrl, /\/original-image/);
    assert.equal(style.adaptationNotes, "Source treatment, map subject.");
    assert.equal(style.evidence.galleryPair.originalObjectPath, "/test/source.png");
    assert.ok(style.evidence.galleryPair.selectedAt);
  }
  assert.match(w.runs[0].message, /gallery_publication.pair_published=3/);
});

test("admin-approved prompt-only maps enter Explore without invented source attribution", async () => {
  const w = worker();
  w.styles.push({
    id: "admin-style-test-2026-10-20",
    postId: "admin-style-test:2026-10-20",
    origin: "prompt",
    author: "Jourika",
    sourceUrl: "",
    promptSourceUrl: "",
    title: "Paper collage",
    description: "Layered paper map",
    originalPrompt: "A direct admin-entered prompt",
    adaptedPrompt: "A readable Kyoto itinerary map",
    sampleItinerary: "Kyoto sample",
    objectPath: "/test/manual-map.png",
    status: "ready",
    likes: 0,
    reposts: 0,
    score: 0,
    discoveredAt: new Date(),
    evidence: { adminApproved: true, inputMode: "prompt-only", qualityChecked: true },
  });
  const feed = await w.refresh.getExploreFeed();
  assert.equal(feed.styles.length, 1);
  assert.equal(feed.styles[0].origin, "prompt");
  assert.equal(feed.styles[0].imageUrl.includes("/image"), true);
  assert.equal(feed.styles[0].sourceUrl, undefined);
  assert.equal(feed.styles[0].promptSourceUrl, undefined);
  assert.equal(feed.styles[0].originalImageUrl, undefined);
});

test("different artworks in the same style family may publish; catalogue similarity is counted, not rejected", async () => {
  const w = worker({ sameStyle: true, similarToCatalogue: true });
  await w.refresh.refreshExplore(true);
  assert.equal(w.imageCalls, 3);
  assert.equal((await w.refresh.getExploreFeed()).styles.length, 3);
  assert.match(w.runs[0].message, /image_quality.warning.similar_catalogue_style=3/);
  assert.equal(await w.refresh.refreshExplore(true, true), "already-attempted");
  assert.equal(w.imageCalls, 3, "Looser style validation never enlarges the daily image budget");
});

test("unavailable source art blocks paid generation; rejected pairs retain maps but stay outside the feed", async () => {
  const changed = worker({ sourceFails: true });
  await changed.refresh.refreshExplore(true);
  assert.equal(changed.imageCalls, 0);
  assert.equal((await changed.refresh.getExploreFeed()).styles.length, 0);
  assert.match(changed.runs[0].message, /source_artwork.rejected=8/);

  const rejected = worker({ qualityFails: true });
  await rejected.refresh.refreshExplore(true);
  assert.equal(rejected.imageCalls, 3);
  assert.ok(rejected.styles.every((style) => style.status === "rejected" && style.objectPath));
  assert.equal((await rejected.refresh.getExploreFeed()).styles.length, 0);
});

function savedMapFixture(w) {
  w.runs.push({ day: w.refresh.utcDay(), status: "success", imageAttempts: 1, searchRequests: 2,
    startedAt: new Date(), finishedAt: new Date() });
  w.styles.push({ id: "saved", postId: "123", origin: "x", author: "creator", status: "ready",
    originalPrompt: "Verified public prompt", promptSourceUrl: "https://x.com/creator/status/124",
    objectPath: "/test/existing.png", adaptedPrompt: "Existing adapted prompt", discoveredAt: new Date(),
    evidence: { promptAvailable: true, qualityChecked: true }, sampleItinerary: "Kyoto" });
  w.observations.push({ postId: "123", evidence: { author: "creator", authorId: "creator-id",
    imageHash: "reviewed-source-hash", promptAvailable: true } });
}

test("saved-map recovery publishes a real pair with one lookup and one review, without generating a new image", async () => {
  const w = worker();
  savedMapFixture(w);
  const result = await w.savedPair.recoverSavedGalleryPair("saved");
  assert.equal(result.status, "published");
  assert.equal(w.imageCalls, 0);
  assert.deepEqual(w.claims, ["x", "analysis"]);
  assert.equal(w.runs[0].imageAttempts, 1);
  assert.equal(w.runs[0].searchRequests, 2);
  assert.equal(w.styles[0].objectPath, "/test/existing.png");
  assert.equal((await w.refresh.getExploreFeed()).styles.length, 1);
  assert.equal((await w.savedPair.recoverSavedGalleryPair("saved")).status, "already-paired");
  assert.deepEqual(w.claims, ["x", "analysis"]);
});

test("a rejected saved pair cannot be repeatedly reviewed and never becomes a gallery card", async () => {
  const w = worker({ qualityFails: true });
  savedMapFixture(w);
  assert.equal((await w.savedPair.recoverSavedGalleryPair("saved")).status, "rejected");
  assert.equal(w.styles[0].objectPath, "/test/existing.png");
  assert.equal(w.styles[0].evidence.galleryPair, undefined);
  await assert.rejects(w.savedPair.recoverSavedGalleryPair("saved"), /already claimed/);
  assert.deepEqual(w.claims, ["x", "analysis"]);
  assert.equal(w.imageCalls, 0);
});

test("saved-pair recovery does not overwrite a map edited during review", async () => {
  const w = worker({ onPairReview: (styles) => { styles[0].adaptedPrompt = "Newer edited prompt"; } });
  savedMapFixture(w);
  await assert.rejects(w.savedPair.recoverSavedGalleryPair("saved"), /changed during review/);
  assert.equal(w.styles[0].evidence.galleryPair, undefined);
  assert.equal(w.styles[0].adaptedPrompt, "Newer edited prompt");
  assert.equal(w.imageCalls, 0);
});

test("concurrent saved-pair recoveries share one durable review claim", async () => {
  const w = worker();
  savedMapFixture(w);
  const results = await Promise.allSettled([
    w.savedPair.recoverSavedGalleryPair("saved"), w.savedPair.recoverSavedGalleryPair("saved"),
  ]);
  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  assert.equal(results.filter((result) => result.status === "rejected").length, 1);
  assert.deepEqual(w.claims, ["x", "analysis"]);
  assert.equal(w.imageCalls, 0);
});

test("saved-pair recovery cannot promote missing provenance or run alongside active daily work", async () => {
  const w = worker();
  savedMapFixture(w);
  w.styles[0].evidence.promptAvailable = false;
  await assert.rejects(w.savedPair.recoverSavedGalleryPair("saved"), /provenance/);
  w.styles[0].evidence.promptAvailable = true;
  w.runs[0].status = "running";
  await assert.rejects(w.savedPair.recoverSavedGalleryPair("saved"), /daily research run/);
  assert.equal(w.claims.length, 0);
  assert.equal(w.imageCalls, 0);
});

test("interrupted zero-image claims become errors, preserve counters, and permit only an explicit retry", async () => {
  const w = worker({ noPrompts: true });
  w.runs.push({ day: w.refresh.utcDay(), status: "running", imageAttempts: 0, generated: 0,
    discoveryRetries: 0, searchRequests: 1, xRequests: 1, analysisRequests: 0,
    startedAt: new Date(Date.now() - 46 * 60 * 1000) });
  assert.equal(await w.refresh.refreshExplore(true), "already-attempted");
  assert.equal(w.runs[0].status, "error");
  assert.equal(w.runs[0].xRequests, 1);
  assert.equal(w.runs[0].searchRequests, 1);
  assert.equal(w.imageCalls, 0);
  assert.equal(await w.refresh.refreshExplore(true, true), "started");
  assert.equal(w.runs[0].discoveryRetries, 1);
  assert.equal(w.runs[0].status, "success");
});

test("interrupted paid runs keep their budget and cannot be retried", async () => {
  const w = worker();
  w.runs.push({ day: w.refresh.utcDay(), status: "running", imageAttempts: 1, generated: 1,
    discoveryRetries: 0, startedAt: new Date(Date.now() - 46 * 60 * 1000) });
  assert.equal(await w.refresh.refreshExplore(true, true), "already-attempted");
  assert.equal(w.runs[0].status, "partial");
  assert.equal(w.runs[0].imageAttempts, 1);
  assert.equal(w.runs[0].generated, 1);
  assert.equal(w.imageCalls, 0);
});

test("an incomplete zero-image run can retry only when daily search budget remains", async () => {
  const w = worker();
  w.runs.push({ day: w.refresh.utcDay(), status: "partial", imageAttempts: 0, generated: 0,
    discoveryRetries: 0, searchRequests: 1, xRequests: 1, analysisRequests: 1,
    startedAt: new Date(Date.now() - 120000) });
  assert.equal(await w.refresh.refreshExplore(true, true), "started");
  assert.equal(w.runs[0].discoveryRetries, 1);
  assert.equal(w.runs[0].imageAttempts, 3);
  assert.equal(w.imageCalls, 3);

  const exhausted = worker();
  exhausted.runs.push({ day: exhausted.refresh.utcDay(), status: "partial", imageAttempts: 0, generated: 0,
    discoveryRetries: 0, searchRequests: 2, xRequests: 9, analysisRequests: 23,
    startedAt: new Date(Date.now() - 120000) });
  assert.equal(await exhausted.refresh.refreshExplore(true, true), "already-attempted");
  assert.equal(exhausted.runs[0].discoveryRetries, 0);
  assert.equal(exhausted.imageCalls, 0);
});

test("an expired worker cannot reserve an image or overwrite a replacement claim", async () => {
  const w = worker({ beforeResearch: (runs) => {
    runs[0].startedAt = new Date(Date.now() + 1000);
  } });
  await w.refresh.refreshExplore(true);
  assert.equal(w.imageCalls, 0);
  assert.equal(w.runs[0].imageAttempts, 0);
  assert.equal(w.runs[0].status, "running");
});

test("a worker reaching its deadline cannot spend an image attempt", async () => {
  const RealDate = Date;
  let now = Date.now();
  class Clock extends RealDate {
    constructor(value) { super(value === undefined ? now : value); }
    static now() { return now; }
  }
  const w = worker({ clock: Clock, beforeResearch: () => { now += 46 * 60 * 1000; } });
  await w.refresh.refreshExplore(true);
  assert.equal(w.imageCalls, 0);
  assert.equal(w.runs[0].imageAttempts, 0);
  assert.equal(await w.refresh.refreshExplore(true), "already-attempted");
  assert.equal(w.runs[0].status, "error");
});

test("transient database disconnects retry only the status write, not discovery or images", async () => {
  const w = worker({ searchFails: true, terminalWriteFailures: 1 });
  await w.refresh.refreshExplore(true);
  assert.equal(w.runs[0].status, "error");
  assert.ok(w.runs[0].finishedAt);
  assert.equal(w.imageCalls, 0);
  assert.equal(w.runs[0].discoveryRetries, 0);
});

test("the direct X path uses a bounded request and never falls back after an X error", async () => {
  let calls = 0;
  const x = load("x-discovery.ts", {}, {
    process: { env: { X_BEARER_TOKEN: "unit-test-placeholder" } },
    fetch: async (url, init) => {
      calls++;
      assert.equal(new URL(url).origin, "https://api.x.com");
      assert.ok(init.signal instanceof AbortSignal);
      assert.equal(init.headers.Authorization, "Bearer unit-test-placeholder");
      return { ok: false, status: 402, json: async () => ({}) };
    },
  });
  await assert.rejects(x.xRequest("/2/tweets/search/recent?query=art"), (e) => e instanceof x.XAccessError && e.status === 402);
  assert.equal(calls, 1);
});

test("admin X URL parsing accepts only post links on X's HTTPS domains", () => {
  const x = load("x-discovery.ts", {});
  assert.equal(x.xStatusIdFromUrl("https://x.com/SethCritchley/status/2123043346948170037"), "2123043346948170037");
  assert.equal(x.xStatusIdFromUrl("https://twitter.com/example/status/1234567890/photo/1"), "1234567890");
  for (const value of [
    "http://x.com/example/status/1234567890",
    "https://x.com.evil.example/example/status/1234567890",
    "https://example.com/example/status/1234567890",
    "https://x.com/home",
  ]) assert.throws(() => x.xStatusIdFromUrl(value));
});

test("admin test input accepts bounded prompts and validated X URLs", () => {
  const x = load("x-discovery.ts", {});
  const api = load("manual-style-test.ts", {
    "@workspace/db": {
      db: {}, exploreManualRunsTable: {}, exploreManualStyleTestsTable: {},
      exploreRunsTable: {}, exploreStylesTable: {},
    },
    "drizzle-orm": { and() {}, desc() {}, eq() {}, lt() {}, sql() {} },
    "@workspace/integrations-openai-ai-server/image": { generateImageBuffer() {} },
    "./adapt-prompt": {},
    "./gallery-publication": {},
    "./gallery-pairs": load("gallery-pairs.ts", {}),
    "./x-discovery": { ...x },
    "./research-budget": {},
    "./visual-review": {},
    "./sample-storage": {},
  });
  const prompt = "A sufficiently detailed static-image prompt with transferable visual style.";
  const validPrompt = api.validateManualStyleTestInput({ type: "prompt", value: ` ${prompt} ` });
  assert.equal(validPrompt.type, "prompt");
  assert.equal(validPrompt.value, prompt);
  const validUrl = api.validateManualStyleTestInput({
    type: "x-url", value: "https://x.com/SethCritchley/status/2123043346948170037",
  });
  assert.equal(validUrl.type, "x-url");
  assert.equal(validUrl.value, "https://x.com/SethCritchley/status/2123043346948170037");
  assert.throws(() => api.validateManualStyleTestInput({ type: "prompt", value: "too short" }), /40 characters/);
  assert.throws(() => api.validateManualStyleTestInput({ type: "x-url", value: "https://example.com/status/1" }), /https:\/\/x.com/);
  assert.throws(() => api.validateManualStyleTestInput({ type: "prompt", value: "x".repeat(8001) }), /8,000/);
});

test("only passing admin test maps can be published, with optional X source pairing", async () => {
  const manualTable = { name: "manual-style", id: "id" };
  const styleTable = { name: "styles", postId: "postId", status: "status", id: "id" };
  const sourceRow = (overrides = {}) => ({
    id: "latest", day: "2026-10-20", status: "success", title: "Paper collage",
    description: "Layered paper map", originalPrompt: "Original prompt text",
    adaptedPrompt: "Adapted itinerary prompt", adaptationNotes: "Preserved the paper texture.",
    objectPath: "/test/map.png", quality: { pass: true }, finishedAt: new Date("2026-10-20T12:00:00Z"),
    sourcePostUrl: null, promptSourceUrl: null, sourceImageUrl: null, sourceObjectPath: null,
    sourceAuthor: null, ...overrides,
  });
  async function publishFixture(testResult) {
    const manualRows = [testResult], styleRows = [];
    const rows = (table) => table === manualTable ? manualRows : styleRows;
    const db = {
      select: () => ({ from: (table) => {
        let predicate = () => true;
        const query = { where: (p) => { predicate = p; return query; }, limit: () => query,
          then: (resolve) => Promise.resolve(rows(table).filter(predicate)).then(resolve) };
        return query;
      } }),
      insert: (table) => ({ values: (value) => ({ onConflictDoNothing: () => ({ returning: async () => {
        const target = rows(table);
        if (target.some((row) => row.postId === value.postId)) return [];
        target.push(value);
        return [{ id: value.id }];
      } }) }) }),
    };
    const api = load("manual-style-test.ts", {
      "@workspace/db": { db, exploreManualRunsTable: {}, exploreManualStyleTestsTable: manualTable,
        exploreRunsTable: {}, exploreStylesTable: styleTable },
      "drizzle-orm": { and() {}, desc() {}, eq: (key, val) => (row) => row[key] === val, lt() {}, sql() {} },
      "@workspace/integrations-openai-ai-server/image": {},
      "./adapt-prompt": { SAMPLE_ITINERARY: "Three-day Kyoto itinerary", SAMPLE_LAYOUT: "" },
      "./gallery-publication": {},
      "./gallery-pairs": load("gallery-pairs.ts", {}),
      "./x-discovery": { xStatusIdFromUrl() {}, lookupReviewCandidates() {}, promptSources() {} },
      "./research-budget": { ResearchBudgetError: class extends Error {} },
      "./visual-review": { ADVISORY_MAP_CHECKS: ["dailyRoutesClear", "geographyPlausible", "distinctFromCatalogue"], passesMapQuality: (quality) => quality.pass, reviewGeneratedMap() {}, reviewSourceVisual() {} },
      "./sample-storage": { getSampleFile: () => ({ exists: async () => [true] }) },
    });
    return { api, styleRows };
  }

  const promptOnly = await publishFixture(sourceRow());
  const publishedPrompt = await promptOnly.api.publishManualStyleTest();
  assert.equal(publishedPrompt.published, true);
  assert.equal(promptOnly.styleRows[0].origin, "prompt");
  assert.equal(promptOnly.styleRows[0].sourceUrl, "");
  assert.equal(promptOnly.styleRows[0].evidence.inputMode, "prompt-only");
  assert.equal(promptOnly.styleRows[0].evidence.galleryPair, undefined);
  assert.equal((await promptOnly.api.publishManualStyleTest()).alreadyPublished, true);

  const withX = await publishFixture(sourceRow({
    sourcePostUrl: "https://x.com/creator/status/12345",
    promptSourceUrl: "https://x.com/creator/status/12346",
    sourceImageUrl: "https://pbs.twimg.com/media/source.png",
    sourceObjectPath: "/test/source.png",
    sourceAuthor: "creator",
  }));
  await withX.api.publishManualStyleTest();
  assert.equal(withX.styleRows[0].origin, "x");
  assert.equal(withX.styleRows[0].evidence.galleryPair.originalObjectPath, "/test/source.png");
  assert.equal(withX.styleRows[0].promptSourceUrl, "https://x.com/creator/status/12346");

  const rejected = await publishFixture(sourceRow({ quality: { pass: false } }));
  await assert.rejects(rejected.api.publishManualStyleTest(), /did not pass/);
  assert.equal(rejected.styleRows.length, 0);
});

test("a missing X token produces an actionable error without making a request", async () => {
  let calls = 0;
  const x = load("x-discovery.ts", {}, { fetch: async () => { calls++; throw new Error("must not fetch"); } });
  await assert.rejects(x.xRequest("/2/tweets/search/recent?query=art"), (e) => {
    assert.ok(e instanceof x.XConnectionError);
    assert.equal(e.reason, "identity");
    assert.match(x.publicFailure(e), /X_BEARER_TOKEN/);
    return true;
  });
  assert.equal(calls, 0);
});

test("failed images consume the limit, are unpublished, and cannot be retried by admin", async () => {
  const w = worker({ imageFails: true });
  await w.refresh.refreshExplore(true);
  assert.equal(w.imageCalls, 3);
  assert.equal(w.runs[0].status, "partial");
  assert.ok(w.styles.every((s) => s.status === "failed"));
  assert.equal(await w.refresh.refreshExplore(true, true), "already-attempted");
});

test("no usable published prompts means no image calls and at most eight source checks", async () => {
  const w = worker({ noPrompts: true });
  await w.refresh.refreshExplore(true);
  assert.equal(w.imageCalls, 0);
  assert.equal(w.sourceCalls, 8);
  assert.equal(w.runs[0].status, "success");
  assert.match(w.runs[0].message, /prompt\.reason\.model_marked_unusable=8/);
});

test("X access failure is explicit; recovery retries are admin-only and bounded", async () => {
  const w = worker({ searchFails: true });
  await w.refresh.refreshExplore(true);
  assert.equal(w.runs[0].status, "error");
  assert.match(w.runs[0].message, /API enrollment\/access/);
  assert.equal(w.imageCalls, 0);
  assert.equal(await w.refresh.refreshExplore(true), "already-attempted");
  for (let i = 0; i < 2; i++) {
    w.runs[0].startedAt = new Date(Date.now() - 120000);
    assert.equal(await w.refresh.refreshExplore(true, true), "started");
  }
  w.runs[0].startedAt = new Date(Date.now() - 120000);
  assert.equal(await w.refresh.refreshExplore(true, true), "already-attempted");
});

test("prompt adaptation rejects invented original prompts", async () => {
  const sources = [{ id: "123", text: "Here is a published prompt with enough words for an actual illustration technique." }];
  let lastRequest;
  const make = (originalPrompt, metadata = {}) => load("adapt-prompt.ts", {
    "@workspace/integrations-openai-ai-server": { openai: { chat: { completions: {
      create: async (request) => { lastRequest = request; return { choices: [{ message: { content: JSON.stringify({
        usable: true, sourceId: "123", originalPrompt, title: "Paper", description: "Layered paper map",
         sourceMedium: "static-image", requiresReferenceImage: false,
         preservedFeatures: ["Layered paper", "Soft lighting"], adaptationNotes: "Transfer the treatment, not the subject.",
         adaptedPrompt: "Layered paper. Soft lighting. " + "Adapted illustrated travel itinerary map styling with readable labels and every stop included. ".repeat(2),
        ...metadata,
      }) } }] }; },
    } } } },
    "../logger": { logger: { warn() {} } },
  });
  const rejectionReasons = [];
  assert.equal(await make("A fabricated prompt that is definitely not present in the source post.")
    .adaptPrompt(sources, undefined, undefined, reason => rejectionReasons.push(reason)), null);
  assert.deepEqual(rejectionReasons, ["original_prompt_not_in_public_post"]);
  assert.ok(await make(sources[0].text).adaptPrompt(sources));
  const normalized = await make(sources[0].text, { title: "T".repeat(100), description: "D".repeat(500) }).adaptPrompt(sources);
  assert.equal(normalized.title.length, 80);
  assert.equal(normalized.description.length, 300);
  assert.equal(normalized.originalPrompt, sources[0].text, "Verbatim provenance must never be truncated");
  assert.equal(await make(sources[0].text, { sourceMedium: "video" }).adaptPrompt(sources), null);
  assert.equal(await make(sources[0].text, { requiresReferenceImage: true }).adaptPrompt(sources), null);
  assert.equal(await make(sources[0].text, { preservedFeatures: [] }).adaptPrompt(sources), null);
  const warnings = [];
  const paraphrased = await make(sources[0].text, { preservedFeatures: ["Layered paper with diffused illumination"] })
    .adaptPrompt(sources, undefined, undefined, undefined, undefined,
      { sourceReferenceAvailable: true, onWarning: (reason) => warnings.push(reason) });
  assert.ok(paraphrased, "A useful single feature and paraphrasing are not automatic rejections");
  assert.deepEqual(warnings, ["paraphrased_preserved_features"]);
  assert.match(lastRequest.messages[0].content, /original X artwork WILL be supplied/);
  assert.doesNotMatch(lastRequest.messages[0].content, /supplies NO reference/);
  assert.equal(await make(sources[0].text, { requiresReferenceImage: true })
    .adaptPrompt(sources, undefined, undefined, undefined, undefined, { sourceReferenceAvailable: true }), null,
    "A supplied style reference does not authorize inventing additional unavailable input");
  assert.ok(await make(sources[0].text).adaptPrompt(sources, undefined, undefined, undefined, undefined,
    { manualPrompt: true }), "Admin-entered prompts use the same adaptation checks without requiring X authorship");
  assert.match(lastRequest.messages[0].content, /admin supplied a prompt directly/i);
});

test("missing adaptation fields get one budgeted schema-repair attempt, then reject cleanly", async () => {
  const sources = [{ id: "123", text: "Here is a published prompt with enough words for an actual illustration technique." }];
  const valid = {
    usable: true, sourceId: "123", originalPrompt: sources[0].text, title: "Paper", description: "Layered paper map",
    sourceMedium: "static-image", requiresReferenceImage: false,
    preservedFeatures: ["Layered paper", "Soft lighting"],
    adaptationNotes: "Transfer the treatment, not the subject.",
    adaptedPrompt: "Layered paper. Soft lighting. " + "Adapted illustrated travel itinerary map styling with readable labels and every stop included. ".repeat(2),
  };
  let calls = 0, budgetClaims = 0;
  const api = load("adapt-prompt.ts", {
    "@workspace/integrations-openai-ai-server": { openai: { chat: { completions: {
      create: async (request) => {
        calls++;
        assert.equal(request.response_format.type, "json_schema");
        assert.equal(request.response_format.json_schema.strict, true);
        return { choices: [{ message: { content: JSON.stringify(calls === 1
          ? Object.fromEntries(Object.entries(valid).filter(([key]) => key !== "adaptedPrompt"))
          : valid) } }] };
      },
    } } } },
    "../logger": { logger: { warn() {} } },
  });
  const adapted = await api.adaptPrompt(sources, undefined, async () => { budgetClaims++; });
  assert.equal(adapted.adaptedPrompt, valid.adaptedPrompt);
  assert.equal(calls, 2);
  assert.equal(budgetClaims, 2, "each model attempt reserves its own analysis slot");

  calls = 0; budgetClaims = 0;
  const invalid = load("adapt-prompt.ts", {
    "@workspace/integrations-openai-ai-server": { openai: { chat: { completions: {
      create: async () => { calls++; return { choices: [{ message: { content: "{\"usable\":true}" } }] }; },
    } } } },
    "../logger": { logger: { warn() {} } },
  });
  const rejectionReasons = [];
  assert.equal(await invalid.adaptPrompt(sources, undefined, async () => { budgetClaims++; },
    reason => rejectionReasons.push(reason)), null);
  assert.equal(calls, 2);
  assert.equal(budgetClaims, 2);
  assert.match(rejectionReasons[0], /^invalid_schema_after_repair_.*adaptedPrompt/);
});

test("visual review accepts new named techniques, uses structured output, and still rejects malformed or unsuitable sources", async () => {
  const classification = { usable: true, originalArtwork: true, title: "Illustration", description: "A visual style",
    technique: "digital illustration", composition: "scene", palette: "muted" };
  const visual = load("visual-review.ts", {
    "node:crypto": { createHash: () => ({ update() { return this; }, digest: () => "hash" }) },
    "@workspace/integrations-openai-ai-server": { openai: { chat: { completions: {
      create: async (request) => {
        assert.equal(request.response_format.type, "json_schema");
        assert.equal(request.response_format.json_schema.strict, true);
        return { choices: [{ message: { content: JSON.stringify(classification) } }] };
      },
    } } } },
    "./adapt-prompt": { SAMPLE_ITINERARY: "Example", SAMPLE_LAYOUT: "North up" },
  }, {
    fetch: async () => ({
      ok: true,
      headers: { get: () => "image/png" },
      body: { async *[Symbol.asyncIterator]() { yield Buffer.from("image"); } },
    }),
  });
  const reasons = [];
  const candidate = {
    imageUrl: "https://pbs.twimg.com/media/example.png",
    post: { id: "post-1", text: "A sufficiently long source caption for review.", author_id: "author-1" },
  };
  const result = await visual.reviewSourceVisual(candidate, reason => reasons.push(reason));
  assert.equal(result.visual.technique, "digital-art");
  assert.equal(reasons.length, 0);
  classification.composition = "invalid-layout";
  assert.equal(await visual.reviewSourceVisual(candidate, reason => reasons.push(reason)), null);
  assert.deepEqual(reasons, ["invalid_schema_composition"]);
  classification.composition = "scene";
  classification.usable = false;
  assert.equal(await visual.reviewSourceVisual(candidate, reason => reasons.push(reason)), null);
  assert.equal(reasons.at(-1), "model_marked_unusable");
  classification.usable = true;
  classification.originalArtwork = false;
  const advisory = await visual.reviewSourceVisual(candidate, reason => reasons.push(reason));
  assert.equal(advisory.visual.originalArtwork, false, "originalArtwork is advisory, not a rejection");
  classification.originalArtwork = true;
  classification.usable = false;
  classification.title = ""; classification.description = ""; classification.technique = "";
  const before = reasons.length;
  assert.equal(await visual.reviewSourceVisual(candidate, reason => reasons.push(reason)), null);
  assert.deepEqual(reasons.slice(before), ["model_marked_unusable"], "empty fields on an unusable source are not a schema error");
});

test("visual selection records per-author and review-cap rejections", () => {
  const research = load("research.ts", {
    "@workspace/db": { db: {}, exploreObservationsTable: {}, exploreStylesTable: {} },
    "drizzle-orm": { desc() {}, eq() {}, gt() {} },
    "../logger": { logger: { warn() {} } },
    "./x-discovery": { discoverCandidates() {}, lookupReviewCandidates() {}, XAccessError: class XAccessError extends Error {} },
    "./visual-review": { reviewSourceVisual: async () => null },
    "./research-budget": { RESEARCH_LIMITS: { visuallyReviewedPosts: 16 },
      reserveResearchCall: async () => {}, ResearchBudgetError: class ResearchBudgetError extends Error {} },
    "./trend-ranking": { rankStyleEvidence() {}, styleKey() {}, textFingerprint() {} },
    "./research-eligibility": {},
  });
  const diagnostics = new (load("validation-diagnostics.ts", {}).ExploreValidationDiagnostics)();
  const candidates = Array.from({ length: 20 }, (_, i) => ({
    post: { id: `${i}`, author_id: `author-${i}`, created_at: new Date().toISOString() },
    imageUrl: `https://pbs.twimg.com/${i}`, score: 20 - i, author: `author-${i}`,
  }));
  const selected = research.selectVisualCandidates(candidates, diagnostics);
  assert.equal(selected.length, 16);
  assert.equal(diagnostics.snapshot()["selection.selected_for_visual_review"], 16);
  assert.equal(diagnostics.snapshot()["selection.reason.visual_review_limit"], 4);
});

test("release snapshot imports are additive and cannot lower budgets or overwrite production content", async () => {
  const z = apiRequire("zod/v4").z;
  const tables = Object.fromEntries(["styles", "runs", "observations", "manual"].map((name) => [name,
    Object.assign({ name }, Object.fromEntries(["id", "day", "postId", "imageAttempts", "recoveryAttempts",
      "discoveryRetries", "xRequests", "searchRequests", "analysisRequests", "status", "objectPath", "adaptedPrompt"].map(k => [k, k])))]));
  const stored = { styles: [{ id: "old", postId: "p", title: "Production title" }], observations: [],
    runs: [{ day: "2026-10-19", imageAttempts: 3, xRequests: 10, searchRequests: 2, analysisRequests: 25, discoveryRetries: 1 }],
    manual: [{ day: "2026-10-19", imageAttempts: 1, recoveryAttempts: 1 }] };
  const tx = { update: table => ({ set: changes => ({ where: async predicate => {
    stored[table.name].filter(predicate).forEach(row => Object.assign(row, changes));
  } }) }), insert: table => ({ values: row => {
    const data = stored[table.name];
    const key = table.name === "styles" ? "id" : table.name === "observations" ? "postId" : "day";
    let result;
    const insert = () => {
      if (result) return result;
      if (data.some(r => r[key] === row[key] || (table.name === "styles" && r.postId === row.postId))) return result = [];
      data.push({ ...row });
      return result = [{ id: row.id }];
    };
    return {
      onConflictDoNothing: () => ({ returning: async () => insert(), then: resolve => Promise.resolve(insert()).then(resolve) }),
      onConflictDoUpdate: async ({ set }) => {
        const existing = data.find(r => r[key] === row[key]);
        if (!existing) return insert();
        Object.keys(set).forEach(k => { existing[k] = Math.max(existing[k] ?? 0, row[k] ?? 0); });
      },
    };
  } }) };
  const schema = z.any();
  const api = load("seed-snapshot.ts", {
    "@workspace/db": { db: { transaction: fn => fn(tx) },
      exploreStylesTable: tables.styles, exploreRunsTable: tables.runs,
      exploreObservationsTable: tables.observations, exploreManualRunsTable: tables.manual,
      exploreStyleSnapshotSchema: schema, exploreRunSnapshotSchema: schema,
      exploreObservationSnapshotSchema: schema, exploreManualRunSnapshotSchema: schema },
    "drizzle-orm": { sql: () => null, eq: (key, value) => row => row[key] === value,
      and: (...predicates) => row => predicates.every(p => p(row)) },
  });
  const seed = { version: 1, generatedAt: null,
    styles: [{ id: "old", postId: "p", title: "Stale title" }, { id: "new", postId: "q", title: "Imported style" }],
    observations: [{ postId: "q", evidence: {} }],
    runs: [{ day: "2026-10-19", imageAttempts: 0, xRequests: 2, searchRequests: 1, analysisRequests: 5, discoveryRetries: 0 }],
    manualRuns: [{ day: "2026-10-19", imageAttempts: 0, recoveryAttempts: 0 }] };
  assert.equal((await api.restoreExploreSnapshot(seed)).insertedStyles, 1);
  assert.equal((await api.restoreExploreSnapshot(seed)).insertedStyles, 0);
  assert.equal(stored.styles[0].title, "Production title");
  assert.equal(stored.styles.length, 2);
  assert.equal(stored.observations.length, 1);
  assert.equal(stored.runs[0].imageAttempts, 3);
  assert.equal(stored.runs[0].analysisRequests, 25);
  assert.equal(stored.manual[0].imageAttempts, 1);
  assert.equal(stored.manual[0].recoveryAttempts, 1);
  Object.assign(stored.styles[0], { status: "ready", objectPath: "/old.png", adaptedPrompt: "Old prompt" });
  const replacement = { ...stored.styles[0], title: "Approved replacement", objectPath: "/new.png", adaptedPrompt: "New prompt" };
  const preview = { ...replacement, id: "preview", postId: "preview-key", status: "preview-ready",
    evidence: { kind: "user-authorized-prompt-preview", sourceStyleId: "old",
      approvedAt: "2026-10-20T18:00:00Z", previousObjectPath: "/old.png", previousAdaptedPrompt: "Old prompt" } };
  const approvedSeed = { ...seed, styles: [replacement, preview] };
  await api.restoreExploreSnapshot(approvedSeed);
  assert.equal(stored.styles[0].objectPath, "/new.png");
  assert.equal(stored.styles[0].adaptedPrompt, "New prompt");
  stored.styles[0].title = "Newer production edit";
  await api.restoreExploreSnapshot(approvedSeed);
  assert.equal(stored.styles[0].title, "Newer production edit", "Reapplying approval must be idempotent");
  Object.assign(stored.styles[0], { objectPath: "/old.png", adaptedPrompt: "Independent production edit" });
  await api.restoreExploreSnapshot(approvedSeed);
  assert.equal(stored.styles[0].adaptedPrompt, "Independent production edit", "Do not overwrite a different production revision");
});

test("sample image URLs change with object revisions without exposing storage paths", () => {
  const { sampleImageUrl } = load("sample-image-url.ts", {});
  const previous = sampleImageUrl("sample", "/private/old.png");
  assert.notEqual(previous, sampleImageUrl("sample", "/private/new.png"));
  assert.equal(previous, sampleImageUrl("sample", "/private/old.png"));
  assert.doesNotMatch(previous, /private|old\.png/);
});

test("gallery styles resolve only published IDs and use their server-owned map prompts", async () => {
  const table = { id: "id", status: "status", origin: "origin", discoveredAt: "discoveredAt", score: "score",
    objectPath: "objectPath" };
  const preset = { id: "preset-watercolor", promptSuffix: "Existing preset", translations: { en: { name: "Preset" } } };
  const rows = [
    { id: "explore-curated-ghibli", title: "Ghibli-inspired", description: "Hand-painted map",
      origin: "curated", status: "ready", adaptedPrompt: "The exact persisted travel-map prompt" },
    { id: "admin-style-test", title: "Approved prompt", description: "Prompt-only map",
      origin: "prompt", status: "ready", objectPath: "/stored/map.png", adaptedPrompt: "Approved prompt map" },
    { id: "pending-style", title: "Pending", origin: "x", status: "pending", adaptedPrompt: "Not published" },
    { id: "failed-style", title: "Failed", origin: "x", status: "failed", adaptedPrompt: "Not published" },
  ];
  const db = { select: () => ({ from: () => {
    let predicate = () => true;
    const query = { where: (p) => { predicate = p; return query; }, orderBy: () => query, limit: () => query,
      then: (resolve) => Promise.resolve(rows.filter(predicate)).then(resolve) };
    return query;
  } }) };
  const api = load("generation-styles.ts", {
    "./gallery-pairs": load("gallery-pairs.ts", {}),
    "./sample-image-url": load("sample-image-url.ts", {}),
    "@workspace/db": { db, exploreStylesTable: table },
    "../../routes/itinerary/styles": { STYLES: [preset] },
    "drizzle-orm": { eq: (key, value) => (row) => row[key] === value,
      and: (...p) => (row) => p.every((fn) => fn(row)), desc: (key) => key,
      or: (...p) => (row) => p.some((fn) => fn(row)), isNotNull: (key) => (row) => row[key] != null,
      sql: () => () => false },
  });
  assert.equal(await api.resolveGenerationStyle(preset.id), preset);
  const selected = await api.resolveGenerationStyle("explore-curated-ghibli");
  assert.equal(selected.promptSuffix, rows[0].adaptedPrompt);
  assert.equal(selected.translations.en.name, "Ghibli-inspired");
  assert.equal(selected.origin, "curated");
  assert.equal(selected.previewImageUrl, "/api/explore/styles/explore-curated-ghibli/image");
  const promptStyle = await api.resolveGenerationStyle("admin-style-test");
  assert.equal(promptStyle.origin, "prompt");
  for (const id of ["pending-style", "failed-style", "invented-style"]) {
    assert.equal(await api.resolveGenerationStyle(id), undefined);
  }
  const available = await api.listGenerationStyles();
  assert.equal(available.length, 3);
  assert.equal(available[0].origin, "preset");
  assert.equal(available[1].id, rows[0].id);
  assert.equal(available[2].id, rows[1].id);
});

test("starter catalogue has eight distinct reusable itinerary-map prompts", () => {
  const { CURATED_STYLES, curatedPrompt } = load("curated-styles.ts", {});
  assert.equal(CURATED_STYLES.length, 8);
  assert.equal(new Set(CURATED_STYLES.map((s) => s.slug)).size, 8);
  for (const style of CURATED_STYLES) {
    const prompt = curatedPrompt(style);
    assert.match(prompt, /travel itinerary MAP/);
    assert.match(prompt, /north-up/);
    assert.match(prompt, /numbered stop markers/);
    assert.match(prompt, /Made by Jourika/);
    assert.ok(prompt.includes(style.art));
    assert.ok(!prompt.includes("Kyoto"), "Reusable prompts must not force the sample destination");
  }
});

test("itinerary drafts survive style-gallery navigation and clear intentionally", () => {
  const values = new Map();
  const sessionStorage = { getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) };
  const drafts = load("../../../../travel-viz/src/lib/itinerary-draft.ts", {}, { sessionStorage });
  drafts.saveItineraryDraft({ itinerary: "Day 1: London, Tower Bridge", source: "quick_start" });
  const restored = drafts.readItineraryDraft();
  assert.equal(restored.itinerary, "Day 1: London, Tower Bridge");
  assert.equal(restored.source, "quick_start");
  drafts.saveItineraryDraft({ itinerary: "", source: "manual" });
  assert.equal(drafts.readItineraryDraft().itinerary, "");
  assert.equal(values.size, 0);
});

test("quality rejection is unpublished, uses the attempt budget, and never regenerates the same artwork", async () => {
  const w = worker({ qualityFails: true, sameStyle: true, sameArtwork: true });
  await w.refresh.refreshExplore(true);
  assert.equal(w.imageCalls, 1);
  assert.equal(w.styles.length, 1);
  assert.equal(w.styles[0].status, "rejected");
  assert.equal(w.runs[0].imageAttempts, 1);
  assert.equal(w.styles.filter((s) => s.status === "ready").length, 0);
  assert.equal(await w.refresh.refreshExplore(true, true), "already-attempted");
});

test("authorized manual test has its own one-attempt ledger and never resets the daily budget", async () => {
  const w = worker({ imageFails: true });
  w.runs.push({ day: new Date().toISOString().slice(0, 10), status: "partial",
    imageAttempts: 3, generated: 3 });
  const result = await w.refresh.runOneTimeExploreTest();
  assert.equal(w.imageCalls, 1);
  assert.equal(result.imageAttempts, 1);
  assert.equal(w.runs[0].imageAttempts, 3);
  assert.equal(w.runs[0].generated, 3);
  assert.equal(w.runs[0].status, "partial");
  await assert.rejects(w.refresh.runOneTimeExploreTest(), /already claimed/);
  assert.equal(w.imageCalls, 1, "Restarting the manual test cannot repeat a paid call");
});

const clock = new Date("2026-10-20T12:00:00Z");
function observation(i, hoursAgo = 10, overrides = {}) {
  const iso = (hours) => new Date(clock.getTime() - hours * 3600000).toISOString();
  return { postId: `${i}`, authorId: `author-${i}`, author: `creator${i}`, postedAt: iso(hoursAgo),
    firstObservedAt: iso(0), lastObservedAt: iso(0), imageHash: `art-${i}`,
    textFingerprint: `different-caption-${i}`, engagement: 10, followers: 100,
    promptAvailable: false,
    visual: { title: "Layered paper", description: "Paper-cut landscape", technique: "paper-cut", composition: "scene", palette: "pastel" },
    ...overrides };
}

test("cold start never claims a trend; spread and viral single posts have different labels", () => {
  const ranking = load("trend-ranking.ts", {});
  const spread = ranking.rankStyleEvidence([1, 2, 3].map(i => observation(i)), clock)[0];
  assert.equal(spread.label, "emerging");
  assert.equal(spread.historyReady, false);
  assert.equal(spread.growthPercent, null);
  assert.equal(spread.promptAvailable, false);
  assert.equal(ranking.rankStyleEvidence([observation(1, 1, { engagement: 100000 })], clock)[0].label, "popular-post");
  assert.equal(ranking.rankStyleEvidence([observation(1)], clock)[0].label, "candidate");
});

test("copied images, repeated captions, same author and duplicate posts do not fabricate style spread", () => {
  const { rankStyleEvidence } = load("trend-ranking.ts", {});
  let rows = [observation(1), observation(2, 10, { imageHash: "art-1" }), observation(1)];
  assert.equal(rankStyleEvidence(rows, clock)[0].independentAuthors, 1);
  rows = [observation(1, 10, { textFingerprint: "a".repeat(80) }), observation(2, 10, { textFingerprint: "a".repeat(80) })];
  assert.equal(rankStyleEvidence(rows, clock)[0].postCount, 1);
  rows = [observation(1), observation(2, 10, { authorId: "author-1" })];
  assert.equal(rankStyleEvidence(rows, clock)[0].independentAuthors, 1);
});

test("trending requires measured, style-specific history and a positive nonzero baseline", () => {
  const { rankStyleEvidence } = load("trend-ranking.ts", {});
  const history = observation(0, 130, { firstObservedAt: new Date(clock.getTime() - 120 * 3600000).toISOString(),
    observedDays: ["2026-10-15", "2026-10-17", "2026-10-20"] });
  const rows = [history, observation(1, 80), observation(2, 10), observation(3, 20), observation(4, 30)];
  const result = rankStyleEvidence(rows, clock)[0];
  assert.equal(result.historyReady, true);
  assert.equal(result.growthPercent, 200);
  assert.equal(result.label, "trending");
  const noBaseline = rankStyleEvidence(rows.filter(o => o.postId !== "1"), clock)[0];
  assert.equal(noBaseline.growthPercent, null);
  assert.equal(noBaseline.label, "emerging");
  const newStyle = observation(5, 4, { visual: { ...history.visual, technique: "watercolor" } });
  const groups = rankStyleEvidence([...rows, newStyle], clock);
  assert.equal(groups.find(g => g.styleKey.startsWith("watercolor:")).historyReady, false);
});

test("expired/future works do not count; scores cap large-account influence and distinguish visual variants", () => {
  const { rankStyleEvidence, styleKey } = load("trend-ranking.ts", {});
  assert.equal(rankStyleEvidence([observation(1, 200), observation(2, -1)], clock).length, 0);
  const small = rankStyleEvidence([observation(1, 1, { engagement: 100, followers: 100 })], clock)[0];
  const large = rankStyleEvidence([observation(1, 1, { engagement: 100, followers: 10000000 })], clock)[0];
  assert.ok(small.score >= large.score);
  const v = observation(1).visual;
  assert.notEqual(styleKey(v), styleKey({ ...v, composition: "isometric" }));
});

test("source selection mixes recency/engagement, bounds analysis, and caps each account", () => {
  const { selectVisualCandidates } = load("research.ts", {
    "@workspace/db": {}, "drizzle-orm": {}, "../logger": {},
    "./x-discovery": {}, "./visual-review": {},
    "./research-budget": { RESEARCH_LIMITS: { visuallyReviewedPosts: 16 } }, "./trend-ranking": {},
    "./research-eligibility": {},
  });
  const candidates = Array.from({ length: 80 }, (_, i) => ({
    post: { id: `${i}`, author_id: `author-${Math.floor(i / 5)}`, created_at: new Date(clock.getTime() - i * 60000).toISOString() },
    imageUrl: "https://pbs.twimg.com/media/sample.jpg", score: i, author: `creator${i}`,
  }));
  const chosen = selectVisualCandidates(candidates);
  assert.equal(chosen.length, 16);
  const counts = new Map();
  chosen.forEach(c => counts.set(c.post.author_id, (counts.get(c.post.author_id) ?? 0) + 1));
  assert.ok([...counts.values()].every(n => n <= 2));
  assert.ok(chosen.some(c => c.post.id === "0"));
  assert.ok(chosen.some(c => c.post.id === "79"));
});

test("published style families allow new variants but exact posts and copied artwork remain ineligible", () => {
  const ranking = load("trend-ranking.ts", {});
  const { selectEligibleStyleCandidates } = load("research-eligibility.ts", { "./trend-ranking": ranking });
  const diagnostics = new (load("validation-diagnostics.ts", {}).ExploreValidationDiagnostics)();
  const visual = { technique: "watercolor", composition: "poster", palette: "muted" };
  const oldHash = "a".repeat(64);
  const makeObservation = (id, hash = id.repeat(64)) => ({
    postId: id, authorId: `author-${id}`, author: `creator-${id}`, visual, imageHash: hash, engagement: 100 - Number(id),
  });
  const old = makeObservation("1", oldHash);
  const copy = makeObservation("2", oldHash);
  const variants = [makeObservation("3"), makeObservation("4")];
  const refreshed = [old, copy, ...variants];
  const candidates = refreshed.map((o) => ({ post: { id: o.postId }, author: o.author }));
  const family = ranking.styleKey(visual);
  const published = [{ postId: old.postId, evidence: { styleKey: family, sourceImageHash: oldHash } }];
  const selected = selectEligibleStyleCandidates([{ styleKey: family }], refreshed, candidates, published, [old], diagnostics);
  assert.deepEqual(Array.from(selected, (entry) => entry.observation.postId), ["3", "4"]);
  assert.equal(diagnostics.snapshot()["eligibility.reason.post_already_published"], 1);
  assert.equal(diagnostics.snapshot()["eligibility.reason.duplicate_artwork"], 1);
  assert.equal(diagnostics.snapshot()["eligibility.variant_of_published_style_family"], 2);
  assert.equal(diagnostics.snapshot()["eligibility.reason.style_already_published"], undefined);

  const legacyPair = [{ postId: old.postId, evidence: {
    galleryPair: { originalObjectPath: `/bucket/explore/original-1-${oldHash.slice(0, 12)}.jpg` },
  } }];
  const legacySelection = selectEligibleStyleCandidates([{ styleKey: family }], [copy, ...variants], candidates,
    legacyPair, []);
  assert.deepEqual(Array.from(legacySelection, (entry) => entry.observation.postId), ["3", "4"],
    "Old pairs still deduplicate their actual source image without needing fresh X requests");
});

test("looser eligibility still caps two independent creators per family and eight prompt candidates overall", () => {
  const ranking = load("trend-ranking.ts", {});
  const { selectEligibleStyleCandidates } = load("research-eligibility.ts", { "./trend-ranking": ranking });
  const observations = [];
  const ranked = [];
  for (let family = 0; family < 6; family++) {
    const visual = { technique: `medium-${family}`, composition: "poster", palette: "muted" };
    ranked.push({ styleKey: ranking.styleKey(visual) });
    for (let creator = 0; creator < 3; creator++) {
      const id = `${family}-${creator}`;
      observations.push({ postId: id, authorId: id, visual, imageHash: `unique-image-${id}`, engagement: 30 - creator });
    }
  }
  const candidates = observations.map((o) => ({ post: { id: o.postId } }));
  const selected = selectEligibleStyleCandidates(ranked, observations, candidates, [], []);
  assert.equal(selected.length, 8);
  const perFamily = new Map();
  for (const entry of selected) perFamily.set(entry.evidence.styleKey, (perFamily.get(entry.evidence.styleKey) ?? 0) + 1);
  assert.ok([...perFamily.values()].every((count) => count <= 2));
});

test("discovery uses two bounded searches with different ordering and deduplicates overlap", async () => {
  const requests = [];
  let claims = 0;
  const api = load("x-discovery.ts", {}, {
    process: { env: { X_BEARER_TOKEN: "unit-test-placeholder" } },
    async fetch(url) {
      requests.push(url);
      return { ok: true, json: async () => ({
        data: [{ id: "post", text: "My original watercolor illustration and published workflow prompt",
          author_id: "author", created_at: clock.toISOString(), attachments: { media_keys: ["photo"] } }],
        includes: { users: [{ id: "author", username: "creator", public_metrics: { followers_count: 10 } }],
          media: [{ media_key: "photo", type: "photo", url: "https://pbs.twimg.com/media/example.jpg" }] },
      }) };
    },
  });
  const diagnostics = new (load("validation-diagnostics.ts", {}).ExploreValidationDiagnostics)();
  const candidates = await api.discoverCandidates(async () => { claims++; }, diagnostics);
  assert.equal(claims, 2);
  assert.equal(requests.length, 2);
  assert.ok(requests[0].includes("sort_order=recency"));
  assert.ok(requests[1].includes("sort_order=relevancy"));
  assert.ok(requests.every(r => r.includes("max_results=25")));
  const firstQuery = new URL(requests[0], "https://x.test").searchParams.get("query");
  const secondQuery = new URL(requests[1], "https://x.test").searchParams.get("query");
  assert.match(firstQuery, /line art/);
  assert.match(firstQuery, /architectural/);
  assert.match(firstQuery, /pastel/);
  assert.match(secondQuery, /gpt image 2\.6/);
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].followers, 10);
  assert.equal(diagnostics.snapshot()["discovery.posts_received"], 2);
  assert.equal(diagnostics.snapshot()["discovery.reason.duplicate_search_result"], 1);
  const recovery = await api.discoverCandidates(async () => {
    if (++claims > 3) {
      const error = new Error("No search slots remain");
      error.name = "ResearchBudgetError";
      throw error;
    }
  });
  assert.equal(recovery.length, 1);
  assert.equal(requests.length, 3, "A denied slot must not issue another external request");
});

test("safety and map fidelity remain mandatory while catalogue similarity is advisory; untrusted hosts are blocked", async () => {
  let fetchCalls = 0;
  const visual = load("visual-review.ts", {
    "@workspace/integrations-openai-ai-server": {}, "./adapt-prompt": {},
  }, { fetch: () => { fetchCalls++; throw new Error("Network forbidden in tests"); } });
  const quality = { safe: true, allStopsPresent: true, labelsReadable: true, dailyRoutesClear: true,
    geographyPlausible: true, styleMatches: true, distinctFromCatalogue: true, reason: "Pass" };
  assert.equal(visual.passesMapQuality(quality), true);
  assert.equal(visual.passesMapQuality({ ...quality, distinctFromCatalogue: false }), true);
  for (const key of ["safe", "allStopsPresent", "labelsReadable", "styleMatches"]) {
    assert.equal(visual.passesMapQuality({ ...quality, [key]: false }), false, key);
  }
  for (const key of ["dailyRoutesClear", "geographyPlausible", "distinctFromCatalogue"]) {
    assert.equal(visual.passesMapQuality({ ...quality, [key]: false }), true, `${key} is advisory`);
  }
  for (const url of ["http://127.0.0.1/private", "https://pbs.twimg.com.attacker.invalid/photo", "https://user:pass@pbs.twimg.com/photo"]) {
    await assert.rejects(visual.reviewSourceVisual({ imageUrl: url, post: { text: "" } }), /Only X-hosted/);
  }
  assert.equal(fetchCalls, 0);
  const normalized = visual.parseSourceReview({ usable: true, originalArtwork: true,
    title: "T".repeat(100), description: "D".repeat(500), technique: "watercolor",
    composition: "scene", palette: "pastel" });
  assert.equal(normalized.title.length, 80);
  assert.equal(normalized.description.length, 300);
  assert.equal(visual.parseSourceReview({ ...normalized, technique: "Digital Illustration" }).technique, "digital-art");
  assert.equal(visual.parseSourceReview({ ...normalized, technique: "watercolour" }).technique, "watercolor");
  assert.equal(visual.parseSourceReview({ ...normalized, technique: "cyanotype-print" }).technique, "cyanotype-print");
  assert.throws(() => visual.parseSourceReview({ ...normalized, technique: [] }));
});

test("gallery source storage preserves the screened artwork hash and rejects changed art before saving", async () => {
  const saved = [];
  let hash = "screened-image-hash";
  const publication = load("gallery-publication.ts", {
    "./gallery-pairs": load("gallery-pairs.ts", {}),
    "./visual-review": { readPublicPhoto: async () => ({ bytes: Buffer.from("source"), mime: "image/jpeg", hash }) },
    "./sample-storage": { sampleObjectPath: (id) => `/test/${id}.png`,
      getSampleFile: (p) => ({ save: async (_bytes, options) => saved.push({ path: p, mime: options.metadata.contentType }) }) },
  });
  const candidate = { post: { id: "123" }, imageUrl: "https://pbs.twimg.com/media/source.jpg" };
  const source = await publication.prepareGallerySource(candidate, hash);
  assert.equal(source.originalPhotoUrl, candidate.imageUrl);
  assert.match(source.originalObjectPath, /\.jpg$/);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].mime, "image/jpeg");
  hash = "changed-image-hash";
  await assert.rejects(publication.prepareGallerySource(candidate, "screened-image-hash"), /changed since visual review/);
  assert.equal(saved.length, 1, "Never publish a replacement source image under the original observation");
  await assert.rejects(publication.prepareGallerySource(candidate, ""), /Reviewed source artwork is required/);
});

test("combined map review sends actual source and map images in the correct order and preserves every quality gate", async () => {
  let request, calls = 0;
  const quality = { safe: true, allStopsPresent: true, labelsReadable: true, dailyRoutesClear: true,
    geographyPlausible: true, styleMatches: true, distinctFromCatalogue: true, reason: "Pass" };
  const visual = load("visual-review.ts", {
    "@workspace/integrations-openai-ai-server": { openai: { chat: { completions: {
      create: async (r) => { calls++; request = r;
        return { choices: [{ message: { content: JSON.stringify(quality) } }] }; },
    } } } },
    "./adapt-prompt": { SAMPLE_ITINERARY: "Required stops", SAMPLE_LAYOUT: "North up" },
  });
  const result = await visual.reviewGeneratedMap(Buffer.from("map"), "Map prompt", [],
    { bytes: Buffer.from("original"), mime: "image/jpeg" });
  assert.equal(calls, 1);
  const images = request.messages[1].content.filter((part) => part.type === "image_url");
  assert.equal(images.length, 2);
  assert.equal(images[0].image_url.url, `data:image/jpeg;base64,${Buffer.from("original").toString("base64")}`);
  assert.equal(images[1].image_url.url, `data:image/png;base64,${Buffer.from("map").toString("base64")}`);
  assert.match(request.messages[0].content, /Compare the actual pair/);
  assert.match(request.messages[0].content, /FIRST image/);
  assert.match(request.messages[0].content, /ADVISORY flag/);
  assert.equal(visual.passesMapQuality(result), true);
  assert.equal(visual.passesMapQuality({ ...result, styleMatches: false }), false);
});

test("research caps are atomic across concurrent claims and spent slots remain spent", async () => {
  const row = { day: "2026-10-20", xRequests: 0, searchRequests: 0, analysisRequests: 0 };
  const table = { day: "day", xRequests: "xRequests", searchRequests: "searchRequests", analysisRequests: "analysisRequests" };
  const api = load("research-budget.ts", {
    "@workspace/db": { exploreRunsTable: table, db: { update: () => ({ set: changes => ({
      where: predicate => ({ returning: async () => {
        if (!predicate(row)) return [];
        Object.entries(changes).forEach(([key, value]) => { row[key] = typeof value === "function" ? value(row) : value; });
        return [{ day: row.day }];
      } }),
    }) }) } },
    "drizzle-orm": {
      eq: (key, value) => r => r[key] === value,
      lt: (key, value) => r => r[key] < value,
      and: (...predicates) => r => predicates.every(p => p(r)),
      sql: (_parts, key) => r => r[key] + 1,
    },
  });
  await Promise.allSettled(Array.from({ length: 10 }, () => api.reserveResearchCall(row.day, "search")));
  assert.equal(row.searchRequests, 2);
  await Promise.allSettled(Array.from({ length: 30 }, () => api.reserveResearchCall(row.day, "x")));
  assert.equal(row.xRequests, 12);
  await Promise.allSettled(Array.from({ length: 50 }, () => api.reserveResearchCall(row.day, "analysis")));
  assert.equal(row.analysisRequests, 28);
  await assert.rejects(api.reserveResearchCall(row.day, "search"), api.ResearchBudgetError);
  await assert.rejects(api.reserveResearchCall("other-day", "analysis"), api.ResearchBudgetError);
});

test("research UI shows honest cold-start, observation-only and AI-quality disclosures with sources", () => {
  const travelRequire = createRequire(path.resolve(__dirname, "../../travel-viz/package.json"));
  const React = travelRequire("react");
  const { renderToStaticMarkup } = travelRequire("react-dom/server");
  const ui = load("../../../../travel-viz/src/components/style-evidence.tsx", {
    "react/jsx-runtime": travelRequire("react/jsx-runtime"),
    "lucide-react": travelRequire("lucide-react"),
  });
  const empty = renderToStaticMarkup(React.createElement(ui.StyleWatch, { discoveries: [] }));
  assert.match(empty, /No recent evidence collected/);
  const { rankStyleEvidence } = load("trend-ranking.ts", {});
  const evidence = rankStyleEvidence([observation(1), observation(2)], clock)[0];
  const markup = renderToStaticMarkup(React.createElement(ui.StyleWatch, { discoveries: [evidence] }));
  assert.match(markup, /Emerging in sample/);
  assert.doesNotMatch(markup, />Trending in sample</);
  assert.match(markup, /Observation only/);
  assert.match(markup, /https:\/\/x.com\/creator1\/status\/1/);
  const checked = renderToStaticMarkup(React.createElement(ui.StyleEvidence, {
    evidence: { ...evidence, promptAvailable: true, qualityChecked: true },
  }));
  assert.match(checked, /verified verbatim/);
  assert.match(checked, /not human approval or verified map accuracy/);
});

test("Explore shows X and approved prompt entries without showing authored or unknown styles", () => {
  const travelRequire = createRequire(path.resolve(__dirname, "../../travel-viz/package.json"));
  const React = travelRequire("react");
  const { renderToStaticMarkup } = travelRequire("react-dom/server");
  const source = { id: "x-sample", origin: "x", title: "X sample", description: "Source treatment",
    author: "creator", sourceUrl: "https://x.com/creator/status/123",
    promptSourceUrl: "https://x.com/creator/status/124", originalPrompt: "Verbatim source prompt",
    adaptedPrompt: "Experimental map prompt", sampleItinerary: "Sample itinerary",
    imageUrl: "/api/explore/styles/x-sample/image", likes: 10, reposts: 2, score: 20 };
  const promptOnly = { ...source, id: "prompt-only", origin: "prompt", title: "Prompt-only test",
    author: undefined, sourceUrl: undefined, promptSourceUrl: undefined, originalImageUrl: undefined };
  const data = { styles: [source, promptOnly, { ...source, id: "curated", origin: "curated", title: "Authored starter" },
    { ...source, id: "unknown", origin: undefined, title: "Unknown provenance" }],
    status: "success", rankingDescription: "Long methodology that must not appear" };
  const page = load("../../../../travel-viz/src/pages/explore.tsx", {
    react: React, "react/jsx-runtime": travelRequire("react/jsx-runtime"),
    wouter: { Link: ({ children, ...props }) => React.createElement("a", props, children) },
    "@workspace/api-client-react": { useGetExploreStyles: () => ({ data, refetch() {} }),
      getGetExploreStylesQueryKey: () => ["/api/explore"] },
    "lucide-react": travelRequire("lucide-react"),
    "@/components/ui/button": { Button: ({ children, ...props }) => React.createElement("button", props, children) },
    "@/components/ui/skeleton": { Skeleton: () => null },
    "@/hooks/use-toast": { useToast: () => ({ toast() {} }) },
    "@/components/style-evidence": { EvidenceBadge: () => null, StyleEvidence: () => null, StyleWatch: () => null },
  });
  let markup = renderToStaticMarkup(React.createElement(page.default));
  assert.match(markup, /data-testid="card-style-x-sample"/);
  assert.match(markup, /data-testid="card-style-prompt-only"/);
  assert.match(markup, /Admin-approved prompt/);
  assert.doesNotMatch(markup, /Authored starter|Unknown provenance|text-explore-explainer|text-ranking|details-research-method/);
  assert.match(markup, /Experimental adaptation/);
  assert.match(markup, /Verbatim source prompt/);
  assert.match(markup, /https:\/\/x.com\/creator\/status\/123/);
  assert.match(markup, /button-copy-prompt-x-sample/);
  data.styles = data.styles.filter(s => s.origin !== "x" && s.origin !== "prompt");
  markup = renderToStaticMarkup(React.createElement(page.default));
  assert.match(markup, /No styles published yet/);
  assert.doesNotMatch(markup, /data-testid="card-style-/);
});

test("automatic refresh is weekly on the scheduled UTC weekday", () => {
  const { refresh } = worker();
  const monday = new Date("2026-12-28T00:05:00Z");
  const wednesday = new Date("2026-12-23T19:00:00Z");
  assert.equal(refresh.REFRESH_WEEKDAY_UTC, 1);
  assert.equal(refresh.isScheduledRefreshDay(monday), true);
  assert.equal(refresh.isScheduledRefreshDay(wednesday), false);
  assert.equal(refresh.nextRefreshDate(wednesday).toISOString(), "2026-12-28T00:00:00.000Z");
  assert.equal(refresh.nextRefreshDate(monday).toISOString(), "2027-01-04T00:00:00.000Z");
});
