import { Router, type IRouter } from "express";
import { db, generationsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

// Public share page used by Twitter/X / Threads / Facebook crawlers.
// We mount this under /api because the api-server only owns the /api path
// in our reverse proxy. The exact URL doesn't matter to the crawlers —
// they just need a publicly fetchable HTML page with og: meta tags
// pointing at a publicly fetchable image.
//
// Why this exists: x.com/intent/post has no parameter that accepts an
// image attachment or external image URL. The only reliable way to make a
// posted tweet show our generated map is to give X a `?url=` that returns
// an HTML page with `<meta property="og:image">` — X's crawler will then
// render a "summary_large_image" card with our PNG inline. Caveat: X
// caches og:image aggressively (~24h), so we key the share URL on the
// immutable generation id; re-rendering the same id cannot show a new
// image until the cache expires.

// generations.id is a Postgres uuid column; passing a non-uuid value to
// the query throws a "invalid input syntax for type uuid" 500. Validate
// the shape up front so bots/scrapers hitting `/api/share/foo` get a
// proper 404 instead of polluting the error logs.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

import { getPublicOrigin as sharedGetPublicOrigin } from "../lib/public-origin";
function getPublicOrigin(req: import("express").Request): string {
  const fromShared = sharedGetPublicOrigin(req);
  if (fromShared) return fromShared;
  // Legacy dev fallback (kept verbatim for backwards-compat).
  const host = (req.get("host") ?? "").replace(/[\r\n\s]/g, "");
  if (!/^[a-z0-9.\-]+(?::\d+)?$/i.test(host)) return "https://localhost";
  return `https://${host}`;
}

router.get("/share/:id/image.png", async (req, res) => {
  const { id } = req.params;
  if (!id || !UUID_RE.test(id)) {
    res.status(404).send("not found");
    return;
  }
  try {
    const [row] = await db
      .select({ imageBase64: generationsTable.imageBase64 })
      .from(generationsTable)
      .where(eq(generationsTable.id, id))
      .limit(1);
    if (!row) {
      res.status(404).send("not found");
      return;
    }
    const buf = Buffer.from(row.imageBase64, "base64");
    res.setHeader("Content-Type", "image/png");
    res.setHeader("Content-Length", String(buf.length));
    // Long cache — the image at this id is immutable. X's crawler caches
    // anyway; this just helps repeated views.
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.send(buf);
  } catch (err) {
    req.log.error({ err, id }, "share image fetch failed");
    res.status(500).send("error");
  }
});

// Public read of a generation's display data so the home app can prefill
// itinerary + style + show the rendered map when someone opens a shared
// link. Intentionally session-agnostic: anyone with the id can read.
// Returns the same fields the home page already uses for currentResult.
router.get("/share/:id/data", async (req, res) => {
  const { id } = req.params;
  if (!id || !UUID_RE.test(id)) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  try {
    const [row] = await db
      .select({
        id: generationsTable.id,
        title: generationsTable.title,
        itinerary: generationsTable.itinerary,
        styleId: generationsTable.styleId,
        styleName: generationsTable.styleName,
        language: generationsTable.language,
        imageBase64: generationsTable.imageBase64,
        createdAt: generationsTable.createdAt,
      })
      .from(generationsTable)
      .where(eq(generationsTable.id, id))
      .limit(1);
    if (!row) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.json({
      ...row,
      createdAt: row.createdAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err, id }, "share data fetch failed");
    res.status(500).json({ error: "internal_error" });
  }
});

router.get("/share/:id", async (req, res) => {
  const { id } = req.params;
  if (!id || !UUID_RE.test(id)) {
    res.status(404).send("not found");
    return;
  }
  try {
    const [row] = await db
      .select({
        title: generationsTable.title,
        styleName: generationsTable.styleName,
      })
      .from(generationsTable)
      .where(eq(generationsTable.id, id))
      .limit(1);
    if (!row) {
      res.status(404).send("not found");
      return;
    }
    const origin = getPublicOrigin(req);
    const title = row.title?.trim() || row.styleName;
    const heading = `${title} · Jourika`;
    const description = `An AI-illustrated travel map — ${row.styleName}.`;
    const imageUrl = `${origin}/api/share/${encodeURIComponent(id)}/image.png`;
    // Redirect humans (not crawlers) to the home page so they can play
    // with the app. Crawlers identify themselves and we serve the meta
    // tags. We don't sniff UA — instead we serve the meta page to
    // everyone and bounce humans via a small <meta refresh> + JS to /,
    // which keeps Twitter/Facebook crawlers happy (they don't execute JS
    // or follow refreshes) while landing real users on the app.
    const safeHeading = escapeHtml(heading);
    const safeDescription = escapeHtml(description);
    const safeImage = escapeHtml(imageUrl);
    // Land humans on the home app with ?share=<id> so the page can
    // fetch the generation, prefill the itinerary + style, and display
    // the rendered map. Crawlers ignore the meta refresh / JS and just
    // read the og: / twitter: tags above for the inline image card.
    const homeWithShare = `${origin}/?share=${encodeURIComponent(id)}`;
    const safeHome = escapeHtml(homeWithShare);
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${safeHeading}</title>
<meta name="description" content="${safeDescription}">
<meta property="og:type" content="website">
<meta property="og:title" content="${safeHeading}">
<meta property="og:description" content="${safeDescription}">
<meta property="og:image" content="${safeImage}">
<meta property="og:image:width" content="1024">
<meta property="og:image:height" content="1024">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${safeHeading}">
<meta name="twitter:description" content="${safeDescription}">
<meta name="twitter:image" content="${safeImage}">
<meta http-equiv="refresh" content="0; url=${safeHome}">
<link rel="canonical" href="${safeHome}">
</head>
<body>
<p>Redirecting to <a href="${safeHome}">Jourika</a>…</p>
<script>window.location.replace(${JSON.stringify(homeWithShare)});</script>
</body>
</html>`;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.send(html);
  } catch (err) {
    req.log.error({ err, id }, "share page render failed");
    res.status(500).send("error");
  }
});

export default router;
