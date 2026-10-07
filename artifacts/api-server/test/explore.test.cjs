const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const { createRequire } = require("node:module");
const apiRequire = createRequire(path.resolve(__dirname, "../package.json"));

function load(relative, imports) {
  const filename = path.resolve(__dirname, "../src/lib/explore", relative);
  const js = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const context = { exports: {}, require: (id) => imports[id] || apiRequire(id),
    process: { env: { OPENAI_API_KEY: "test-presence-only" } }, Date, setInterval, URLSearchParams };
  vm.runInNewContext(js, context, { filename });
  return context.exports;
}

function worker({ imageFails = false, noPrompts = false, searchFails = false } = {}) {
  const runs = [], styles = [];
  const table = (name) => Object.assign({ table: name }, Object.fromEntries([
    "day", "status", "startedAt", "discoveryRetries", "imageAttempts", "generated", "postId", "id", "score", "discoveredAt",
  ].map((key) => [key, key])));
  const runTable = table("runs"), styleTable = table("styles");
  const rows = (t) => t.table === "runs" ? runs : styles;
  const drizzle = {
    eq: (key, value) => (row) => row[key] === value,
    lt: (key, value) => (row) => row[key] < value,
    gt: (key, value) => (row) => row[key] > value,
    and: (...p) => (row) => p.every((fn) => fn(row)),
    or: (...p) => (row) => p.some((fn) => fn(row)),
    desc: (key) => key,
    sql: () => (row) => row.discoveryRetries + 1,
  };
  const db = {
    insert: (t) => ({
      values: (v) => ({
        onConflictDoNothing: () => ({
          returning: async () => {
            const data = rows(t);
            if (data.some((r) => t === runTable ? r.day === v.day : r.postId === v.postId)) return [];
            const row = { status: t === runTable ? "running" : "pending", imageAttempts: 0, discoveryRetries: 0,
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
            updated = rows(t).filter(predicate);
            for (const row of updated) {
              for (const [key, value] of Object.entries(changes)) row[key] = typeof value === "function" ? value(row) : value;
            }
            return updated;
          };
          return { then: (resolve) => Promise.resolve(apply()).then(resolve), returning: async () => apply() };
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
  const x = load("x-discovery.ts", { "@replit/connectors-sdk": {} });
  const refresh = load("refresh.ts", {
    "node:crypto": { randomUUID: () => `sample-${styles.length}` },
    "@workspace/db": { db, exploreRunsTable: runTable, exploreStylesTable: styleTable },
    "drizzle-orm": drizzle,
    "@workspace/integrations-openai-ai-server/image": { generateImageBuffer: async (_p, _s, _q, options) => {
      imageCalls++; assert.equal(options.maxRetries, 0);
      if (imageFails) throw new Error("Generation failed");
      return Buffer.from("test image bytes, never stored in a real feed");
    } },
    "@workspace/integrations-openai-ai-server/batch": { batchProcess: async (items, fn) => {
      for (const item of items) await fn(item);
    } },
    "../logger": { logger: { warn() {}, error() {} } },
    "./adapt-prompt": { SAMPLE_ITINERARY: "Example", SAMPLE_LAYOUT: "North up",
      adaptPrompt: async () => noPrompts ? null : { title: "Style", description: "Style description", sourceId: "reply",
        originalPrompt: "Published prompt", adaptedPrompt: "Map prompt" } },
    "./x-discovery": { ...x, discoverCandidates: async () => {
      if (searchFails) throw new x.XAccessError(403, "client-not-enrolled");
      return Array.from({ length: 20 }, (_, i) => ({ post: { id: `${i}`, public_metrics: {} }, author: "creator", score: 20 - i }));
    }, promptSources: async () => { sourceCalls++; return []; } },
    "./sample-storage": { storeSample: async (id) => `/test/${id}.png` },
  });
  return { refresh, runs, styles, get imageCalls() { return imageCalls; }, get sourceCalls() { return sourceCalls; } };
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
});

test("X access failure is explicit; recovery retries are admin-only and bounded", async () => {
  const w = worker({ searchFails: true });
  await w.refresh.refreshExplore(true);
  assert.equal(w.runs[0].status, "error");
  assert.match(w.runs[0].message, /developer App attached to an X Project/);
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
  const make = (originalPrompt) => load("adapt-prompt.ts", {
    "@workspace/integrations-openai-ai-server": { openai: { chat: { completions: {
      create: async () => ({ choices: [{ message: { content: JSON.stringify({
        usable: true, sourceId: "123", originalPrompt, title: "Paper", description: "Layered paper map",
        adaptedPrompt: "Adapted illustrated travel itinerary map styling with readable labels and every stop included. ".repeat(2),
      }) } }] }),
    } } } },
  });
  assert.equal(await make("A fabricated prompt that is definitely not present in the source post.").adaptPrompt(sources), null);
  assert.ok(await make(sources[0].text).adaptPrompt(sources));
});
