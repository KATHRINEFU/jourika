import { Resend } from "resend";
import type { Logger } from "pino";

// Resend lets you send from `onboarding@resend.dev` without verifying a
// domain — perfect for getting started. Once a custom Jourika sending
// domain is verified in the Resend dashboard, set RESEND_FROM (e.g.
// "Jourika <hello@jourika.com>") and this picks it up automatically.
const FROM = process.env["RESEND_FROM"] || "Jourika <onboarding@resend.dev>";

let cachedClient: Resend | null = null;
function getClient(): Resend | null {
  const apiKey = process.env["RESEND_API_KEY"];
  if (!apiKey) return null;
  if (!cachedClient) cachedClient = new Resend(apiKey);
  return cachedClient;
}

export type NotifyEmailParams = {
  to: string;
  title: string;
  styleName: string;
  shareUrl: string;
  language: string;
  log: Logger;
};

type Copy = {
  subject: string;
  preheader: string;
  greeting: string;
  heading: string;
  body: string;
  cta: string;
  warning: string;
  signoff: string;
  footer: string;
};

function copyFor(language: string, title: string): Copy {
  if (language === "zh") {
    return {
      subject: `你的 Jourika 地图已生成 ✨ — ${title}`,
      preheader: "你的行程已变成一幅精美的插画地图。",
      greeting: "你好，",
      heading: "你的 Jourika 地图已完成 ✨",
      body: `你的行程《${title}》已被绘成一幅精美的插画世界 —— 可以探索、保存、分享。`,
      cta: "打开我的地图",
      warning: "提醒：可能会让你立刻想订机票 👀",
      signoff: "—— Jourika",
      footer: "由 Jourika 自动发送 — 你订阅了「本次生成完成」的提醒。",
    };
  }
  return {
    subject: `Your Jourika map is ready ✨ — ${title}`,
    preheader: "Your itinerary has been transformed into an illustrated world.",
    greeting: "Hi there,",
    heading: "Your Jourika map is complete ✨",
    body: "Your itinerary has been transformed into a beautifully illustrated world — ready to explore, save, and share.",
    cta: "Open Your Map",
    warning: "Warning: it may seriously increase your urge to book the trip 👀",
    signoff: "— Jourika",
    footer: "Sent by Jourika because you asked to be notified when this map was ready.",
  };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderHtml(copy: Copy, shareUrl: string): string {
  const safeUrl = escapeHtml(shareUrl);
  return `<!doctype html>
<html><body style="margin:0;padding:0;background:#faf7f2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#1f1b16;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(copy.preheader)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#faf7f2;padding:32px 16px;">
  <tr><td align="center">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(31,27,22,0.08);">
      <tr><td style="padding:32px 32px 32px 32px;">
        <div style="font-size:13px;letter-spacing:0.12em;text-transform:uppercase;color:#a07a4a;font-weight:600;">Jourika</div>
        <p style="margin:20px 0 0 0;font-size:16px;line-height:1.55;color:#4a4138;">${escapeHtml(copy.greeting)}</p>
        <h1 style="margin:8px 0 20px 0;font-size:24px;line-height:1.25;font-weight:700;color:#1f1b16;">${escapeHtml(copy.heading)}</h1>
        <p style="margin:0 0 28px 0;font-size:16px;line-height:1.6;color:#4a4138;">${escapeHtml(copy.body)}</p>
        <p style="margin:0 0 28px 0;">
          <a href="${safeUrl}" style="display:inline-block;background:#1f1b16;color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:10px;font-weight:600;font-size:15px;">${escapeHtml(copy.cta)}</a>
        </p>
        <p style="margin:0 0 24px 0;font-size:14px;line-height:1.55;color:#7a6f60;font-style:italic;">${escapeHtml(copy.warning)}</p>
        <p style="margin:0 0 24px 0;font-size:15px;line-height:1.55;color:#1f1b16;">${escapeHtml(copy.signoff)}</p>
        <hr style="border:none;border-top:1px solid #efe7da;margin:0 0 16px 0;">
        <p style="margin:0;font-size:12px;line-height:1.5;color:#8a7e6f;">${escapeHtml(copy.footer)}</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

/**
 * Send a "your map is ready" email via Resend. Returns true on success,
 * false on any failure (caller logs and continues — email failures must
 * never block the user-facing flow).
 */
export async function sendNotifyEmail(params: NotifyEmailParams): Promise<boolean> {
  const { to, title, styleName, shareUrl, language, log } = params;
  const client = getClient();
  if (!client) {
    log.warn({ to: maskEmail(to) }, "notify-email: RESEND_API_KEY not set — skipping send");
    return false;
  }
  const displayTitle = title.trim() || styleName;
  const copy = copyFor(language, displayTitle);
  try {
    const result = await client.emails.send({
      from: FROM,
      to,
      subject: copy.subject,
      html: renderHtml(copy, shareUrl),
      text: `${copy.greeting}\n\n${copy.heading}\n\n${copy.body}\n\n${copy.cta}: ${shareUrl}\n\n${copy.warning}\n\n${copy.signoff}\n\n---\n${copy.footer}`,
    });
    if (result.error) {
      log.error({ err: result.error, to: maskEmail(to) }, "notify-email: Resend returned an error");
      return false;
    }
    log.info(
      { messageId: result.data?.id, to: maskEmail(to), language },
      "notify-email: sent"
    );
    return true;
  } catch (err) {
    log.error({ err, to: maskEmail(to) }, "notify-email: send threw");
    return false;
  }
}

function maskEmail(email: string): string {
  const at = email.indexOf("@");
  if (at <= 1) return "***";
  return `${email[0]}***@${email.slice(at + 1)}`;
}
