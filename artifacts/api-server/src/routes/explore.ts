import { Router, type IRouter } from "express";
import { db, exploreStylesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { GetExploreStylesResponse } from "@workspace/api-zod";
import { basicAuth } from "./admin";
import { getExploreFeed, refreshExplore } from "../lib/explore/refresh";
import { getSampleFile } from "../lib/explore/sample-storage";
import { galleryPair } from "../lib/explore/gallery-pairs";

const router: IRouter = Router();

router.get("/explore/styles/:id/original-image", async (req, res) => {
  try {
    const [style] = await db.select().from(exploreStylesTable)
      .where(eq(exploreStylesTable.id, req.params.id));
    const pair = style?.status === "ready" ? galleryPair(style.evidence) : null;
    if (!pair) {
      res.status(404).json({ error: "Original artwork not available." });
      return;
    }
    const file = getSampleFile(pair.originalObjectPath);
    const [exists] = await file.exists();
    if (!exists) {
      res.status(404).json({ error: "Original artwork missing from storage." });
      return;
    }
    const [metadata] = await file.getMetadata();
    res.type(metadata.contentType || "image/jpeg").set("Cache-Control", "public, max-age=86400");
    file.createReadStream().on("error", (err) => {
      req.log.error({ err, styleId: style.id }, "Original artwork stream failed");
      if (!res.headersSent) res.status(503).json({ error: "Original artwork temporarily unavailable." });
      else res.destroy();
    }).pipe(res);
  } catch (err) {
    req.log.error({ err }, "Original artwork request failed");
    res.status(503).json({ error: "Original artwork temporarily unavailable." });
  }
});

router.get("/explore", async (req, res) => {
  try {
    // Catch up after an autoscaled/sleeping server wakes. Unique daily claim
    // prevents public traffic from triggering additional paid runs.
    await refreshExplore();
    res.set("Cache-Control", "no-store");
    res.json(GetExploreStylesResponse.parse(await getExploreFeed()));
  } catch (err) {
    req.log.error({ err }, "Explore feed failed");
    res.status(503).json({ error: "Explore is temporarily unavailable. Please try again." });
  }
});

router.get("/explore/styles/:id/image", async (req, res) => {
  try {
    const [style] = await db.select().from(exploreStylesTable)
      .where(eq(exploreStylesTable.id, req.params.id));
    if (!style || style.status !== "ready" || !style.objectPath) {
      res.status(404).json({ error: "Sample not available." });
      return;
    }
    const file = getSampleFile(style.objectPath);
    const [exists] = await file.exists();
    if (!exists) {
      res.status(404).json({ error: "Sample image missing from storage." });
      return;
    }
    res.type("png").set("Cache-Control", "public, max-age=86400");
    file.createReadStream().on("error", (err) => {
      req.log.error({ err, styleId: style.id }, "Explore image stream failed");
      if (!res.headersSent) res.status(503).json({ error: "Sample image is temporarily unavailable." });
      else res.destroy();
    }).pipe(res);
  } catch (err) {
    req.log.error({ err }, "Explore image request failed");
    res.status(503).json({ error: "Sample image is temporarily unavailable." });
  }
});

router.post("/admin/explore/refresh", basicAuth, async (req, res) => {
  const site = req.get("sec-fetch-site");
  if ((site && site !== "same-origin" && site !== "none") ||
      req.get("X-Jourika-Admin") !== "explore-refresh") {
    res.status(403).json({ error: "Use the Jourika admin refresh control." });
    return;
  }
  try {
    const result = await refreshExplore(false, true);
    if (result === "already-attempted") {
      res.status(429).json({ error: "Today's run is complete, the retry limit or cooldown is active, or no research budget remains. Only failed or incomplete runs with zero image attempts can be retried." });
      return;
    }
    res.status(202).json({ message: result === "running" ? "Daily refresh is already running." : "Daily refresh started." });
  } catch (err) {
    req.log.error({ err }, "Admin Explore refresh failed");
    res.status(503).json({ error: "Refresh could not start. Check the server logs." });
  }
});

router.get("/admin/explore", basicAuth, async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");
    // Public prompts/messages are rendered via textContent, never HTML.
    const feed = JSON.stringify(await getExploreFeed()).replace(/</g, "\\u003c");
    res.type("html").send(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Explore Admin · Jourika</title>
<style>body{font:16px system-ui;background:#faf7f0;color:#302d26;max-width:800px;margin:40px auto;padding:20px}a{color:#934834}button{padding:12px 18px;font:inherit;background:#934834;color:white;border:0;border-radius:8px;cursor:pointer}button:disabled{opacity:.5}pre{white-space:pre-wrap;background:white;padding:20px;border-radius:12px}p{line-height:1.6}</style></head>
<body><a href="/api/admin">Back to admin</a> · <a href="/explore">Public Explore page</a>
<h1>Explore daily discovery</h1><p>Up to 3 image attempts per UTC day, no automatic image retries. Search checks up to 100 recent posts and up to 8 creators' prompt threads. Posts without a published usable prompt are skipped. Failed or incomplete runs with zero image attempts can be retried here twice per day, with a 60-second cooldown, only while research budget remains.</p>
<p>Refresh runs once each UTC day while the server is awake and catches up when Explore is opened. For daily runs even with no visitors, use an always-on server or schedule the daily worker command.</p>
<button id="refresh">Run today's refresh</button><pre id="status"></pre>
<script>let feed=${feed};const status=document.getElementById('status');const button=document.getElementById('refresh');
function render(){const retryable=feed.status==='error'||feed.status==='partial';status.textContent=JSON.stringify({status:feed.status,message:feed.message,lastAttemptAt:feed.lastAttemptAt,lastSuccessAt:feed.lastSuccessAt,nextRefreshAt:feed.nextRefreshAt,publishedSamples:feed.styles.length},null,2);button.disabled=feed.status==='running'||(!retryable&&!!feed.lastAttemptAt&&new Date(feed.lastAttemptAt).toISOString().slice(0,10)===new Date().toISOString().slice(0,10));button.textContent=retryable?'Retry discovery (if budget remains)':"Run today's refresh"}render();
button.onclick=async()=>{button.disabled=true;try{const r=await fetch('/api/admin/explore/refresh',{method:'POST',headers:{'X-Jourika-Admin':'explore-refresh'}});const data=await r.json();status.textContent=data.message||data.error;if(!r.ok){button.disabled=r.status===429;return}await update()}catch(e){status.textContent='Could not contact server';button.disabled=false}};
async function update(){try{const r=await fetch('/api/explore');if(r.ok){feed=await r.json();render()}}catch(e){}}
setInterval(update,15000);</script></body></html>`);
  } catch (err) {
    req.log.error({ err }, "Explore admin failed");
    res.status(503).type("text").send("Explore admin is temporarily unavailable.");
  }
});

export default router;
