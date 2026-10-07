import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import { timingSafeEqual } from "node:crypto";
import { db, generationsTable, notifySubscriptionsTable } from "@workspace/db";
import { count, countDistinct, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";

const adminRouter: IRouter = Router();

const REALM = "Jourika Admin";
const PAGE_SIZE = 24;

// Constant-time comparison so brute-forcing the password can't be sped up
// by short-circuit string equality. Length-mismatched inputs short-circuit
// to false, but only after we've allocated a same-length buffer to keep
// timing roughly stable.
function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ab.length !== bb.length) {
    // Still do a comparison of equal-length buffers to even out timing.
    timingSafeEqual(ab, ab);
    return false;
  }
  return timingSafeEqual(ab, bb);
}

export function basicAuth(req: Request, res: Response, next: NextFunction): void {
  const expected = process.env["ADMIN_PASSWORD"];
  if (!expected) {
    res.status(503).type("text/plain").send("Admin disabled: ADMIN_PASSWORD not set on the server.");
    return;
  }
  const header = req.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("basic ")) {
    res.set("WWW-Authenticate", `Basic realm="${REALM}", charset="UTF-8"`);
    res.status(401).type("text/plain").send("Authentication required.");
    return;
  }
  let decoded: string;
  try {
    decoded = Buffer.from(header.slice(6).trim(), "base64").toString("utf8");
  } catch {
    res.set("WWW-Authenticate", `Basic realm="${REALM}", charset="UTF-8"`);
    res.status(401).type("text/plain").send("Invalid credentials.");
    return;
  }
  // Format is "user:password" — username is informational, only the
  // password is checked.
  const sep = decoded.indexOf(":");
  const password = sep === -1 ? decoded : decoded.slice(sep + 1);
  if (!safeEqual(password, expected)) {
    res.set("WWW-Authenticate", `Basic realm="${REALM}", charset="UTF-8"`);
    res.status(401).type("text/plain").send("Invalid credentials.");
    return;
  }
  next();
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtDate(d: Date): string {
  // ISO-ish but human-readable; UTC to avoid server timezone surprises.
  return d.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

adminRouter.get("/admin", basicAuth, async (req, res) => {
  try {
    const pageRaw = Number.parseInt(String(req.query["page"] ?? "1"), 10);
    const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
    const offset = (page - 1) * PAGE_SIZE;

    const [{ total }] = await db
      .select({ total: count() })
      .from(generationsTable);
    const [{ subs }] = await db
      .select({ subs: count() })
      .from(notifySubscriptionsTable);
    const [{ delivered }] = await db
      .select({ delivered: count() })
      .from(notifySubscriptionsTable)
      .where(isNotNull(notifySubscriptionsTable.notifiedAt));

    // Reporting: unique sessions (browsers / devices that have generated
    // at least one map) and quick-start vs manual itinerary breakdown.
    // Legacy rows pre-tracking have NULL `source`; bucket those as "unknown".
    const [{ uniqueSessions }] = await db
      .select({ uniqueSessions: countDistinct(generationsTable.sessionId) })
      .from(generationsTable)
      .where(isNotNull(generationsTable.sessionId));
    const [{ quickStart }] = await db
      .select({ quickStart: count() })
      .from(generationsTable)
      .where(eq(generationsTable.source, "quick_start"));
    const [{ manual }] = await db
      .select({ manual: count() })
      .from(generationsTable)
      .where(eq(generationsTable.source, "manual"));
    const sourceUnknown = total - quickStart - manual;
    const trackedTotal = quickStart + manual;
    const quickStartPct =
      trackedTotal > 0 ? Math.round((quickStart / trackedTotal) * 100) : 0;
    const manualPct =
      trackedTotal > 0 ? Math.round((manual / trackedTotal) * 100) : 0;
    const avgPerSession =
      uniqueSessions > 0 ? (total / uniqueSessions).toFixed(1) : "0.0";

    // Last-7-days activity sparkline (server-local UTC days).
    const dailyRows = await db
      .select({
        day: sql<string>`to_char(date_trunc('day', ${generationsTable.createdAt}), 'YYYY-MM-DD')`,
        n: count(),
      })
      .from(generationsTable)
      .where(sql`${generationsTable.createdAt} >= now() - interval '7 days'`)
      .groupBy(sql`date_trunc('day', ${generationsTable.createdAt})`)
      .orderBy(sql`date_trunc('day', ${generationsTable.createdAt})`);
    const dailyMap = new Map(dailyRows.map((r) => [r.day, r.n]));
    const last7: { label: string; n: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86_400_000);
      const key = d.toISOString().slice(0, 10);
      last7.push({ label: key.slice(5), n: dailyMap.get(key) ?? 0 });
    }
    const maxDaily = Math.max(1, ...last7.map((d) => d.n));

    const rows = await db
      .select({
        id: generationsTable.id,
        title: generationsTable.title,
        styleName: generationsTable.styleName,
        language: generationsTable.language,
        createdAt: generationsTable.createdAt,
        sessionId: generationsTable.sessionId,
        itinerary: generationsTable.itinerary,
        source: generationsTable.source,
      })
      .from(generationsTable)
      .orderBy(desc(generationsTable.createdAt))
      .limit(PAGE_SIZE)
      .offset(offset);

    // Per-row email counts (notify subscriptions linked to this generation).
    const subsByGen = new Map<string, { count: number; emails: string[] }>();
    if (rows.length > 0) {
      const ids = rows.map((r) => r.id);
      const linked = await db
        .select({
          generationId: notifySubscriptionsTable.generationId,
          email: notifySubscriptionsTable.email,
        })
        .from(notifySubscriptionsTable)
        .where(inArray(notifySubscriptionsTable.generationId, ids));
      for (const sub of linked) {
        if (!sub.generationId) continue;
        const cur = subsByGen.get(sub.generationId) ?? { count: 0, emails: [] };
        cur.count += 1;
        if (cur.emails.length < 3) cur.emails.push(sub.email);
        subsByGen.set(sub.generationId, cur);
      }
    }

    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    const cards = rows
      .map((r) => {
        const title = (r.title?.trim() || r.styleName) ?? "(untitled)";
        const subInfo = subsByGen.get(r.id);
        const subBadge = subInfo
          ? `<span class="badge badge-mail" title="${escapeHtml(subInfo.emails.join(", "))}">📧 ${subInfo.count}</span>`
          : "";
        const sessionShort = r.sessionId ? r.sessionId.slice(0, 8) : "—";
        const sourceBadge =
          r.source === "quick_start"
            ? `<span class="badge badge-quick" title="Auto-drafted by the onboarding wizard">⚡ Quick start</span>`
            : r.source === "manual"
            ? `<span class="badge badge-manual" title="User typed or edited the itinerary">✍️ Manual</span>`
            : `<span class="badge" title="Pre-tracking row">·</span>`;
        const itinerarySnippet = (r.itinerary || "").trim().slice(0, 240);
        return `<article class="card">
  <a class="thumb" href="/api/share/${encodeURIComponent(r.id)}/image.png" target="_blank" rel="noopener">
    <img loading="lazy" src="/api/share/${encodeURIComponent(r.id)}/image.png" alt="${escapeHtml(title)}">
  </a>
  <div class="meta">
    <h3 title="${escapeHtml(title)}">${escapeHtml(title)} ${subBadge}</h3>
    <div class="row"><span class="k">Source</span><span>${sourceBadge}</span></div>
    <div class="row"><span class="k">Style</span><span>${escapeHtml(r.styleName)}</span></div>
    <div class="row"><span class="k">Lang</span><span>${escapeHtml(r.language)}</span></div>
    <div class="row"><span class="k">When</span><span>${escapeHtml(fmtDate(r.createdAt))}</span></div>
    <div class="row"><span class="k">Session</span><span class="mono" title="${escapeHtml(r.sessionId ?? "")}">${escapeHtml(sessionShort)}</span></div>
    <div class="row"><span class="k">ID</span><span class="mono" title="${escapeHtml(r.id)}">${escapeHtml(r.id.slice(0, 8))}</span></div>
    <details><summary>Itinerary</summary><pre>${escapeHtml(itinerarySnippet)}${(r.itinerary?.length ?? 0) > 240 ? "…" : ""}</pre></details>
  </div>
</article>`;
      })
      .join("");

    const prevHref = page > 1 ? `?page=${page - 1}` : "";
    const nextHref = page < totalPages ? `?page=${page + 1}` : "";

    const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Jourika Admin · ${total} generations</title>
<meta name="robots" content="noindex,nofollow">
<style>
  :root { color-scheme: light dark; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; background: #f6f4ef; color: #1f1b16; }
  header { padding: 20px 24px; background: #1f1b16; color: #fff; display: flex; align-items: baseline; gap: 18px; flex-wrap: wrap; }
  header h1 { margin: 0; font-size: 20px; letter-spacing: 0.02em; }
  header .stats { color: #d8c9a9; font-size: 13px; }
  header .stats b { color: #fff; font-weight: 600; }
  main { padding: 20px; }
  .grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); }
  .card { background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.06); display: flex; flex-direction: column; }
  .thumb { display: block; aspect-ratio: 4/3; background: #eee; overflow: hidden; }
  .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .meta { padding: 12px 14px 14px; }
  .meta h3 { margin: 0 0 8px; font-size: 15px; font-weight: 600; display: flex; align-items: center; gap: 8px; }
  .row { display: flex; justify-content: space-between; gap: 8px; padding: 2px 0; color: #4a4138; }
  .k { color: #8a7e6f; font-weight: 500; min-width: 60px; }
  .mono { font-family: ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-size: 12px; color: #4a4138; }
  details { margin-top: 8px; }
  details pre { white-space: pre-wrap; word-break: break-word; background: #faf7f2; padding: 8px; border-radius: 6px; font-size: 12px; margin: 6px 0 0; max-height: 160px; overflow: auto; }
  .badge { font-size: 11px; padding: 2px 7px; border-radius: 999px; background: #efe7da; color: #4a4138; font-weight: 500; }
  .badge-mail { background: #ddeede; color: #2e5a3a; }
  .badge-quick { background: #fde7c7; color: #7a4b13; }
  .badge-manual { background: #e1e8f5; color: #2c4570; }
  .dashboard { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); margin-bottom: 22px; }
  .stat { background: #fff; border-radius: 12px; padding: 14px 16px; box-shadow: 0 1px 3px rgba(0,0,0,0.06); }
  .stat .label { color: #8a7e6f; font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; font-weight: 600; }
  .stat .value { font-size: 28px; font-weight: 700; color: #1f1b16; margin-top: 4px; line-height: 1.1; }
  .stat .sub { color: #8a7e6f; font-size: 12px; margin-top: 4px; }
  .breakdown-bar { display: flex; height: 10px; border-radius: 999px; overflow: hidden; background: #efe7da; margin-top: 10px; }
  .breakdown-bar .seg-quick { background: #f3a14a; }
  .breakdown-bar .seg-manual { background: #4a6db5; }
  .breakdown-legend { display: flex; gap: 12px; font-size: 11px; color: #4a4138; margin-top: 8px; flex-wrap: wrap; }
  .breakdown-legend .dot { display: inline-block; width: 8px; height: 8px; border-radius: 999px; vertical-align: middle; margin-right: 5px; }
  .spark { display: flex; align-items: flex-end; gap: 4px; height: 48px; margin-top: 10px; }
  .spark .bar { flex: 1; background: linear-gradient(180deg, #f3a14a, #d97706); border-radius: 3px 3px 1px 1px; min-height: 2px; position: relative; }
  .spark .bar.zero { background: #efe7da; }
  .spark-x { display: flex; gap: 4px; margin-top: 4px; }
  .spark-x span { flex: 1; text-align: center; font-size: 10px; color: #8a7e6f; font-family: ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; }
  nav.pager { display: flex; justify-content: center; gap: 12px; margin: 24px 0 8px; }
  nav.pager a, nav.pager span { padding: 8px 14px; border-radius: 8px; text-decoration: none; background: #fff; color: #1f1b16; box-shadow: 0 1px 2px rgba(0,0,0,0.05); }
  nav.pager span.disabled { color: #b8ad9b; }
  nav.pager .current { background: #1f1b16; color: #fff; }
  .empty { text-align: center; padding: 60px 20px; color: #8a7e6f; }
</style>
</head><body>
<header>
  <h1>Jourika Admin</h1>
  <p><a href="/api/admin/explore">Explore styles · daily refresh status</a></p>
  <div class="stats">
    <b>${total}</b> generations · <b>${subs}</b> notify-me subs (<b>${delivered}</b> delivered) · page <b>${page}</b> of <b>${totalPages}</b>
  </div>
</header>
<main>
  <section class="dashboard">
    <div class="stat">
      <div class="label">Total generations</div>
      <div class="value">${total.toLocaleString()}</div>
      <div class="sub">All time</div>
    </div>
    <div class="stat">
      <div class="label">Unique sessions</div>
      <div class="value">${uniqueSessions.toLocaleString()}</div>
      <div class="sub">${avgPerSession} generations / session</div>
    </div>
    <div class="stat">
      <div class="label">Itinerary source</div>
      <div class="value" style="font-size:18px;line-height:1.3;">
        ⚡ ${quickStart.toLocaleString()} <span style="color:#8a7e6f;font-weight:500;">(${quickStartPct}%)</span><br>
        ✍️ ${manual.toLocaleString()} <span style="color:#8a7e6f;font-weight:500;">(${manualPct}%)</span>
      </div>
      <div class="breakdown-bar" title="Quick start ${quickStartPct}% · Manual ${manualPct}%">
        ${quickStart > 0 ? `<div class="seg-quick" style="width:${quickStartPct}%"></div>` : ""}
        ${manual > 0 ? `<div class="seg-manual" style="width:${manualPct}%"></div>` : ""}
      </div>
      <div class="breakdown-legend">
        <span><span class="dot" style="background:#f3a14a;"></span>Quick start</span>
        <span><span class="dot" style="background:#4a6db5;"></span>Manual</span>
        ${sourceUnknown > 0 ? `<span style="color:#8a7e6f;">+ ${sourceUnknown} legacy</span>` : ""}
      </div>
    </div>
    <div class="stat">
      <div class="label">Notify-me</div>
      <div class="value">${subs.toLocaleString()}</div>
      <div class="sub">${delivered.toLocaleString()} delivered</div>
    </div>
    <div class="stat" style="grid-column: span 2;">
      <div class="label">Last 7 days</div>
      <div class="spark" aria-label="Daily generations, last 7 days">
        ${last7.map((d) => `<div class="bar ${d.n === 0 ? "zero" : ""}" style="height:${Math.max(2, Math.round((d.n / maxDaily) * 100))}%" title="${d.label}: ${d.n}"></div>`).join("")}
      </div>
      <div class="spark-x">
        ${last7.map((d) => `<span>${d.label}</span>`).join("")}
      </div>
    </div>
  </section>
  ${rows.length === 0 ? `<div class="empty">No generations yet.</div>` : `<div class="grid">${cards}</div>`}
  <nav class="pager">
    ${prevHref ? `<a href="${prevHref}">← Prev</a>` : `<span class="disabled">← Prev</span>`}
    <span class="current">${page} / ${totalPages}</span>
    ${nextHref ? `<a href="${nextHref}">Next →</a>` : `<span class="disabled">Next →</span>`}
  </nav>
</main>
</body></html>`;

    res.set("Cache-Control", "no-store, private");
    res.type("text/html").send(html);
  } catch (err) {
    req.log.error({ err }, "admin: failed to render gallery");
    res.status(500).type("text/plain").send("Internal error rendering admin page.");
  }
});

export default adminRouter;
