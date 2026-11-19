import { Router, type IRouter } from "express";
import { db, exploreStylesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { GetExploreStylesResponse } from "@workspace/api-zod";
import { basicAuth } from "./admin";
import { getExploreFeed, refreshExplore } from "../lib/explore/refresh";
import { getSampleFile } from "../lib/explore/sample-storage";
import { galleryPair } from "../lib/explore/gallery-pairs";
import {
  getManualStyleTestMapFile,
  getManualStyleTestStatus,
  publishManualStyleTest,
  startManualStyleTest,
} from "../lib/explore/manual-style-test";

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

router.post("/admin/explore/test", basicAuth, async (req, res): Promise<void> => {
  const site = req.get("sec-fetch-site");
  if ((site && site !== "same-origin" && site !== "none") ||
      req.get("X-Jourika-Admin") !== "style-test") {
    res.status(403).json({ error: "Use the Jourika admin style-test form." });
    return;
  }
  try {
    const result = await startManualStyleTest(req.body);
    res.status(202).json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The test could not start.";
    const status = /already been used|already running|running\./i.test(message) ? 409 : 400;
    res.status(status).json({ error: message });
  }
});

router.get("/admin/explore/test/status", basicAuth, async (req, res): Promise<void> => {
  try {
    res.set("Cache-Control", "no-store");
    res.json(await getManualStyleTestStatus());
  } catch (err) {
    req.log.error({ err }, "Admin style-test status failed");
    res.status(503).json({ error: "Test status is temporarily unavailable." });
  }
});

router.post("/admin/explore/test/publish", basicAuth, async (req, res): Promise<void> => {
  const site = req.get("sec-fetch-site");
  if ((site && site !== "same-origin" && site !== "none") ||
      req.get("X-Jourika-Admin") !== "style-test-publish") {
    res.status(403).json({ error: "Use the Jourika admin gallery approval control." });
    return;
  }
  try {
    res.status(200).json(await publishManualStyleTest());
  } catch (error) {
    const message = error instanceof Error ? error.message : "The test could not be added to Explore.";
    res.status(409).json({ error: message });
  }
});

router.get("/admin/explore/test/map", basicAuth, async (req, res): Promise<void> => {
  try {
    const file = await getManualStyleTestMapFile();
    if (!file) {
      res.status(404).json({ error: "No test map is available yet." });
      return;
    }
    const [exists] = await file.exists();
    if (!exists) {
      res.status(404).json({ error: "The test map is no longer in storage." });
      return;
    }
    res.type("png").set("Cache-Control", "no-store");
    file.createReadStream().on("error", (err) => {
      req.log.error({ err }, "Admin test map stream failed");
      if (!res.headersSent) res.status(503).json({ error: "Test map is temporarily unavailable." });
      else res.destroy();
    }).pipe(res);
  } catch (err) {
    req.log.error({ err }, "Admin test map request failed");
    res.status(503).json({ error: "Test map is temporarily unavailable." });
  }
});

router.get("/admin/explore", basicAuth, async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");
    // Public prompts/messages are rendered via textContent, never HTML.
    const feed = JSON.stringify(await getExploreFeed()).replace(/</g, "\\u003c");
    res.type("html").send(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Explore Admin · Jourika</title>
<style>body{font:16px system-ui;background:#faf7f0;color:#302d26;max-width:900px;margin:40px auto;padding:20px}a{color:#934834}button,select,textarea{padding:12px;font:inherit;border-radius:8px}button{background:#934834;color:white;border:0;cursor:pointer}button:disabled{opacity:.5}pre,.panel{white-space:pre-wrap;background:white;padding:20px;border-radius:12px}p{line-height:1.6}label{display:block;font-weight:650;margin:12px 0 6px}select,textarea{width:100%;box-sizing:border-box;border:1px solid #cfc7b8;background:white;color:inherit}textarea{resize:vertical}img{max-width:100%;height:auto;border-radius:12px}.checks{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px}.checks li{padding:6px}</style></head>
<body><a href="/api/admin">Back to admin</a> · <a href="/explore">Public Explore page</a>
<h1>Explore daily discovery</h1><p>Up to 3 image attempts per UTC day, no automatic image retries. Search checks up to 100 recent posts and up to 8 creators' prompt threads. Posts without a published usable prompt are skipped. Failed or incomplete runs with zero image attempts can be retried here twice per day, with a 60-second cooldown, only while research budget remains.</p>
<p>Refresh runs once each UTC day while the server is awake and catches up when Explore is opened. For daily runs even with no visitors, use an always-on server or schedule the daily worker command.</p>
<section class="panel"><h2>Test a prompt as a travel map</h2>
<p>Enter an image prompt directly, or use an X post URL. X posts go through image screening and author-prompt lookup; direct prompts are checked for travel-map suitability. Both are adapted to the sample three-day Kyoto itinerary, generated once, and AI-screened. Passing maps stay admin-only until you choose to add them to public Explore. Prompt-only entries have no X source link.</p>
<p><strong>Spending limit:</strong> one admin image-test slot per UTC day, shared with the existing one-time test. The slot is consumed when you start, even if eligibility checks reject the source before image generation. Existing daily X and analysis budgets still apply.</p>
<form id="test-form"><label for="test-type">Input type</label>
<select id="test-type"><option value="prompt">Image prompt</option><option value="x-url">X post URL</option></select>
<label for="test-value">Prompt text or X post URL</label>
<textarea id="test-value" rows="9" maxlength="8000" required placeholder="Paste the full image-generation prompt here."></textarea>
<button id="test-submit" type="submit">Run one map test</button></form>
<pre id="test-status" aria-live="polite">Loading today's test status…</pre><div id="test-result"></div></section>
<h2>Daily discovery</h2><button id="refresh">Run today's refresh</button><pre id="daily-status"></pre>
<script>let feed=${feed};const dailyStatus=document.getElementById('daily-status');const refreshButton=document.getElementById('refresh');
function render(){const retryable=feed.status==='error'||feed.status==='partial';dailyStatus.textContent=JSON.stringify({status:feed.status,message:feed.message,lastAttemptAt:feed.lastAttemptAt,lastSuccessAt:feed.lastSuccessAt,nextRefreshAt:feed.nextRefreshAt,publishedSamples:feed.styles.length},null,2);refreshButton.disabled=feed.status==='running'||(!retryable&&!!feed.lastAttemptAt&&new Date(feed.lastAttemptAt).toISOString().slice(0,10)===new Date().toISOString().slice(0,10));refreshButton.textContent=retryable?'Retry discovery (if budget remains)':"Run today's refresh"}render();
refreshButton.onclick=async()=>{refreshButton.disabled=true;try{const r=await fetch('/api/admin/explore/refresh',{method:'POST',headers:{'X-Jourika-Admin':'explore-refresh'}});const data=await r.json();dailyStatus.textContent=data.message||data.error;if(!r.ok){refreshButton.disabled=r.status===429;return}await updateFeed()}catch(e){dailyStatus.textContent='Could not contact server';refreshButton.disabled=false}};
async function updateFeed(){try{const r=await fetch('/api/explore');if(r.ok){feed=await r.json();render()}}catch(e){}}
const testType=document.getElementById('test-type'),testValue=document.getElementById('test-value'),testSubmit=document.getElementById('test-submit'),testStatus=document.getElementById('test-status'),testResult=document.getElementById('test-result');
testType.onchange=()=>{const isUrl=testType.value==='x-url';testValue.maxLength=isUrl?2048:8000;testValue.placeholder=isUrl?'https://x.com/username/status/1234567890':'Paste the full image-generation prompt here.';testValue.value=''};
function addText(tag,text,parent=testResult){const node=document.createElement(tag);node.textContent=text||'';parent.append(node);return node}
function renderTestResult(data){testResult.replaceChildren();if(!data)return;const result=document.createElement('section');result.className='panel';testResult.append(result);addText('h3',data.title||'Latest map test',result);addText('p',data.message,result);addText('p','Status: '+data.status+' · UTC day: '+data.day,result);if(data.sourcePostUrl){const a=document.createElement('a');a.href=data.sourcePostUrl;a.target='_blank';a.rel='noreferrer';a.textContent='Open source post'+(data.sourceAuthor?' by @'+data.sourceAuthor:'');result.append(a)}if(data.sourceImageUrl){const source=document.createElement('img');source.src=data.sourceImageUrl;source.alt='Source artwork from the X post';source.loading='lazy';result.append(source)}if(data.mapUrl){addText('h4','Generated test map',result);const img=document.createElement('img');img.src=data.mapUrl+'?v='+encodeURIComponent(data.startedAt);img.alt='AI-generated test itinerary map';result.append(img)}if(data.description)addText('p',data.description,result);if(data.originalPrompt){addText('h4','Eligible source prompt',result);addText('pre',data.originalPrompt,result)}if(data.adaptedPrompt){addText('h4','Travel-map adaptation',result);addText('pre',data.adaptedPrompt,result)}if(data.adaptationNotes)addText('p','Adaptation notes: '+data.adaptationNotes,result);if(data.quality){addText('h4','AI-assisted map checks',result);const list=document.createElement('ul');list.className='checks';for(const key of ['safe','allStopsPresent','labelsReadable','dailyRoutesClear','geographyPlausible','styleMatches','distinctFromCatalogue']){const li=document.createElement('li');const value=data.quality[key];const label=key.replace(/[A-Z]/g,m=>' '+m.toLowerCase());li.textContent=key==='distinctFromCatalogue'?'catalogue similarity (advisory): '+(value===false?'similar':value===true?'distinct':'not checked'):label+': '+(value===true?'pass':value===false?'fail':'not checked');list.append(li)}result.append(list);addText('p','Review is an AI-assisted screen, not human approval or verified cartographic accuracy.',result)}}
async function publishTestResult(button){button.disabled=true;button.textContent='Adding to Explore…';try{const r=await fetch('/api/admin/explore/test/publish',{method:'POST',headers:{'X-Jourika-Admin':'style-test-publish'}});const data=await r.json();if(!r.ok)throw new Error(data.error||'Could not add the map');testStatus.textContent=data.alreadyPublished?'This test is already in public Explore.':'Added to public Explore.';await updateTestStatus()}catch(e){testStatus.textContent=e.message||'Could not add the map';button.disabled=false;button.textContent='Add passing result to public Explore'}}
async function updateTestStatus(){try{const r=await fetch('/api/admin/explore/test/status',{cache:'no-store'});const data=await r.json();if(!r.ok)throw new Error(data.error||'Status unavailable');testStatus.textContent=data.usedToday?'Today’s UTC test slot is used ('+(data.todayStatus||'complete')+'). '+(data.todayMessage||''):'No admin image test has been claimed today (UTC).';testSubmit.disabled=!!data.usedToday||data.result?.status==='running';renderTestResult(data.result);const oldButton=document.getElementById('publish-test-result');if(oldButton)oldButton.remove();const oldNotice=document.getElementById('published-test-notice');if(oldNotice)oldNotice.remove();if(data.result?.galleryPublished){const notice=addText('p','Added to public Explore.',testResult);notice.id='published-test-notice'}else if(data.result?.status==='success'){const button=addText('button','Add passing result to public Explore',testResult);button.id='publish-test-result';button.dataset.testid='button-add-test-to-explore';button.onclick=()=>publishTestResult(button)}if(data.result?.status==='running')setTimeout(updateTestStatus,3000)}catch(e){testStatus.textContent=e.message||'Test status is unavailable.'}}
document.getElementById('test-form').onsubmit=async(event)=>{event.preventDefault();testSubmit.disabled=true;testStatus.textContent='Starting the eligibility and map test…';try{const r=await fetch('/api/admin/explore/test',{method:'POST',headers:{'Content-Type':'application/json','X-Jourika-Admin':'style-test'},body:JSON.stringify({type:testType.value,value:testValue.value})});const data=await r.json();if(!r.ok)throw new Error(data.error||'Test could not start');testStatus.textContent='Test started. This page will update when each pipeline stage finishes.';await updateTestStatus()}catch(e){testStatus.textContent=e.message||'Test could not start.';testSubmit.disabled=false}};
updateTestStatus();setInterval(updateFeed,15000);</script></body></html>`);
  } catch (err) {
    req.log.error({ err }, "Explore admin failed");
    res.status(503).type("text").send("Explore admin is temporarily unavailable.");
  }
});

export default router;
