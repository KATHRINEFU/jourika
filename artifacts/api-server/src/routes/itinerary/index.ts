import { Router } from "express";
import { db } from "@workspace/db";
import { generationsTable, notifySubscriptionsTable } from "@workspace/db";
import { DraftItineraryBody, GenerateItineraryImageBody, SubscribeNotifyMeBody, UpdateGenerationBody, ValidateDestinationBody } from "@workspace/api-zod";
import { generateImageBuffer } from "@workspace/integrations-openai-ai-server/image";
import { STYLES } from "./styles";
import { and, desc, eq, gte, isNull } from "drizzle-orm";
import { extractPlaces } from "../../lib/geo/extract-places";
import { geocodeBatch } from "../../lib/geo/geocode";
import { buildGeoContext } from "../../lib/geo/build-context";
import { draftItinerary } from "../../lib/draft-itinerary";
import { validateDestination } from "../../lib/validate-destination";
import { sendNotifyEmail } from "../../lib/notify-email";
import { getPublicOrigin } from "../../lib/public-origin";

const itineraryRouter = Router();

// GET /api/itinerary/styles
itineraryRouter.get("/itinerary/styles", async (req, res) => {
  try {
    const styles = STYLES.map(({ id, promptSuffix, previewEmoji, translations }) => ({
      id,
      promptSuffix,
      previewEmoji,
      translations,
    }));
    res.json(styles);
  } catch (err) {
    req.log.error(err, "Failed to get styles");
    res.status(500).json({ error: "internal_error", message: "Failed to get styles" });
  }
});

// POST /api/itinerary/validate-destination — geocoder-backed sanity check
itineraryRouter.post("/itinerary/validate-destination", async (req, res) => {
  const parsed = ValidateDestinationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", message: parsed.error.message });
    return;
  }
  try {
    const result = await validateDestination(parsed.data.destination, req.log);
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to validate destination");
    // Fail open so the wizard isn't blocked by a geocoder outage.
    res.json({ valid: true, reason: "service_unavailable" });
  }
});

// POST /api/itinerary/draft — auto-draft an itinerary text for the onboarding wizard
itineraryRouter.post("/itinerary/draft", async (req, res) => {
  const parsed = DraftItineraryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", message: parsed.error.message });
    return;
  }
  try {
    const itinerary = await draftItinerary(parsed.data, req.log);
    req.log.info(
      { destination: parsed.data.destination, days: parsed.data.days, chars: itinerary.length },
      "itinerary draft generated"
    );
    res.json({ itinerary });
  } catch (err) {
    req.log.error({ err }, "Failed to draft itinerary");
    res.status(500).json({ error: "draft_failed", message: "Couldn't draft an itinerary. Please try again." });
  }
});

// POST /api/itinerary/generate
itineraryRouter.post("/itinerary/generate", async (req, res) => {
  const parsed = GenerateItineraryImageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", message: parsed.error.message });
    return;
  }

  const { itinerary, styleId, language = "en", imageSize = "1536x1024", source } = parsed.data;

  const style = STYLES.find((s) => s.id === styleId);
  if (!style) {
    res.status(400).json({ error: "invalid_style", message: `Style '${styleId}' not found` });
    return;
  }

  // gpt-image-2 generations regularly take 100-250s, which exceeds the
  // ~90s idle-timeout on the public-facing reverse proxy. Flush 200 OK
  // headers immediately and trickle a whitespace byte every 20s to keep the
  // connection alive. Leading whitespace is valid JSON, so the final body
  // still parses cleanly on the client. Errors after headers are flushed
  // are returned as a 200 body containing an `{ error, message }` envelope
  // (the client checks for this).
  res.status(200);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.flushHeaders();
  const keepalive = setInterval(() => {
    if (!res.writableEnded) res.write(" ");
  }, 20_000);

  try {
    const LANGUAGE_INSTRUCTIONS: Record<string, string> = {
      en: "Write all text labels, place names, tips, signage, and annotations on the image in English.",
      zh: "Write all text labels, place names, tips, signage, and annotations on the image in Chinese (中文).",
      es: "Write all text labels, place names, tips, signage, and annotations on the image in Spanish (Español).",
      fr: "Write all text labels, place names, tips, signage, and annotations on the image in French (Français).",
      de: "Write all text labels, place names, tips, signage, and annotations on the image in German (Deutsch).",
      ja: "Write all text labels, place names, tips, signage, and annotations on the image in Japanese (日本語).",
      ko: "Write all text labels, place names, tips, signage, and annotations on the image in Korean (한국어).",
      pt: "Write all text labels, place names, tips, signage, and annotations on the image in Portuguese (Português).",
      it: "Write all text labels, place names, tips, signage, and annotations on the image in Italian (Italiano).",
      ar: "Write all text labels, place names, tips, signage, and annotations on the image in Arabic (العربية), using right-to-left script.",
    };
    const langInstruction = LANGUAGE_INSTRUCTIONS[language] ?? LANGUAGE_INSTRUCTIONS.en;

    // ---- Geographic enrichment (best-effort; never blocks generation) ----
    let geoContext = "";
    let title: string | null = null;
    try {
      const t0 = Date.now();
      const extracted = await extractPlaces(itinerary, req.log);
      const tExtract = Date.now() - t0;
      title = extracted.title;

      if (extracted.stops.length > 0) {
        const t1 = Date.now();
        const result = await geocodeBatch(extracted.stops, req.log);
        const tGeocode = Date.now() - t1;

        const t2 = Date.now();
        geoContext = buildGeoContext(result.stops);
        const tBuildContext = Date.now() - t2;

        const lookups = result.cacheHits + result.cacheMisses;
        const cacheHitRate = lookups > 0 ? result.cacheHits / lookups : 0;
        req.log.info(
          {
            title,
            extractedCount: extracted.stops.length,
            geocodedCount: result.stops.length,
            cacheHits: result.cacheHits,
            cacheMisses: result.cacheMisses,
            cacheHitRate: Number(cacheHitRate.toFixed(3)),
            apiSuccesses: result.apiSuccesses,
            apiFailures: result.apiFailures,
            extractMs: tExtract,
            geocodeMs: tGeocode,
            buildContextMs: tBuildContext,
            totalEnrichmentMs: Date.now() - t0,
            geoContextChars: geoContext.length,
          },
          "geo enrichment complete"
        );
      } else {
        req.log.info({ title, extractMs: tExtract }, "geo enrichment: no places extracted");
      }
    } catch (err) {
      req.log.warn({ err }, "geo enrichment failed — falling back to plain prompt");
      geoContext = "";
    }

    const geoSection = geoContext ? `\n\n---\n${geoContext}\n---\n` : "";

    const prompt = `Create a beautiful illustrated travel itinerary map for the following trip:\n\n${itinerary}\n\n${langInstruction}\n\nBASE REQUIREMENT — THIS IMAGE MUST BE A MAP (non-negotiable, overrides any styling below):\n- The image is fundamentally a MAP of the geographic region containing all listed stops. It must read as a map at first glance.\n- Show recognizable geographic features: coastlines, rivers, islands, terrain, country/region borders, or city street layout — whichever fits the trip's scale.\n- All stops appear in correct relative geographic positions (north/south/east/west preserved) with a clearly visible route line connecting them in order.\n- The viewpoint is top-down or lightly tilted aerial — NOT a landscape painting, portrait, scene illustration, character composition, or movie still. No camera-level scenery shots.\n- If the chosen style suggests anything else (cinematic scene, anime portrait, landscape painting, sticker sheet, poster art), reinterpret that style AS A MAP using its visual language. The map structure wins; the style is the skin on top.\n\n${style.promptSuffix}\n\nImportant: Show all stops on the map with a clear route connecting them in order. At each stop, include a small illustrated icon of the most iconic sight and 1-2 practical travel tips. Make the route path clearly visible. The overall composition should be a shareable, poster-quality travel illustration that still reads unambiguously as a map.\n\nTitle & branding (REQUIRED): Render a clear poster-style title for the trip at the top (or in a visually prominent location appropriate to the chosen style), and directly beneath the title render the subtitle text exactly as: "Made by Jourika". The subtitle must be visibly smaller than the title, clearly legible, spelled exactly "Made by Jourika" (correct casing, no translation, no extra words, no decorative substitutions), and styled to match the artwork. Do not omit the subtitle under any circumstances.${geoSection}`;

    // Time the actual image-model call so future slow generations have a
    // breakdown in the logs (geo enrichment is already logged above).
    const tImage = Date.now();
    const buffer = await generateImageBuffer(
      prompt,
      imageSize as "1024x1024" | "1536x1024" | "1024x1536",
      "medium"
    );
    const imageMs = Date.now() - tImage;
    const imageBase64 = buffer.toString("base64");
    req.log.info(
      {
        imageMs,
        imageSize,
        quality: "medium",
        imageBytes: buffer.length,
        promptChars: prompt.length,
      },
      "image generation complete"
    );

    const [record] = await db
      .insert(generationsTable)
      .values({
        sessionId: req.sessionId,
        itinerary,
        title,
        styleId,
        styleName: style.translations.en?.name ?? style.id,
        prompt,
        imageBase64,
        language,
        geoContext: geoContext || null,
        source: source ?? "manual",
      })
      .returning();

    // Best-effort: link any pending "notify-me" subscriptions for this
    // session to the generation we just produced and fire off the
    // notification email via Resend. Run twice — once immediately, then
    // again after a short delay — to absorb the completion/submit race
    // where the user hits "Notify me" a moment *after* generation
    // actually finishes. The notify-me handler also back-links to a
    // recent generation as a third line of defense. All fire-and-
    // forget so this never delays the response, and email failures
    // never affect the user-facing result.
    const origin = getPublicOrigin(req);
    const shareUrl = `${origin}/api/share/${record.id}`;
    const emailTitle = (record.title ?? "").trim() || record.styleName;

    const linkPending = async () => {
      try {
        const linked = await db
          .update(notifySubscriptionsTable)
          .set({ generationId: record.id, notifiedAt: new Date() })
          .where(
            and(
              eq(notifySubscriptionsTable.sessionId, req.sessionId),
              isNull(notifySubscriptionsTable.generationId)
            )
          )
          .returning({ id: notifySubscriptionsTable.id, email: notifySubscriptionsTable.email });
        if (linked.length > 0) {
          req.log.info(
            { count: linked.length, generationId: record.id },
            "notify-me: linked pending subscriptions to completed generation"
          );
          for (const sub of linked) {
            void sendNotifyEmail({
              to: sub.email,
              title: emailTitle,
              styleName: record.styleName,
              shareUrl,
              language: record.language,
              log: req.log,
            });
          }
        }
      } catch (err) {
        req.log.warn({ err }, "notify-me: failed to link pending subscriptions");
      }
    };
    void linkPending();
    setTimeout(() => void linkPending(), 5000);

    clearInterval(keepalive);
    res.end(
      JSON.stringify({
        id: record.id,
        imageBase64,
        prompt,
        styleId,
        title: record.title,
        createdAt: record.createdAt.toISOString(),
      })
    );
  } catch (err) {
    clearInterval(keepalive);
    req.log.error(err, "Failed to generate itinerary image");
    // Headers were already flushed as 200, so we cannot change the status
    // code. Embed an error envelope in the JSON body; the client checks for
    // `data.error` and surfaces it via the existing error toast.
    if (!res.writableEnded) {
      res.end(
        JSON.stringify({
          error: "generation_failed",
          message: "Image generation failed. Please try again.",
        })
      );
    }
  }
});

// POST /api/itinerary/notify-me — collect an email to notify when the next
// generation for this session completes. Email sending is intentionally
// not wired up yet; we just persist the subscription so it can be linked
// to the resulting generation and fulfilled later.
itineraryRouter.post("/itinerary/notify-me", async (req, res) => {
  const parsed = SubscribeNotifyMeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", message: parsed.error.message });
    return;
  }
  const email = parsed.data.email.trim().toLowerCase();
  // Avoid logging the raw email — record only the domain so we keep
  // observability for delivery debugging without persisting PII.
  const emailDomain = email.includes("@") ? email.slice(email.indexOf("@") + 1) : "unknown";
  try {
    const [inserted] = await db
      .insert(notifySubscriptionsTable)
      .values({ sessionId: req.sessionId, email })
      .returning({ id: notifySubscriptionsTable.id });

    // Race fix: the user may have submitted right *after* the in-flight
    // generation finished. Back-link this subscription to the most
    // recent generation for this session that completed within the last
    // 10 minutes, so we still attribute it to the run the card was
    // shown for. We pick the latest one and link it immediately.
    try {
      const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
      const [recent] = await db
        .select({
          id: generationsTable.id,
          title: generationsTable.title,
          styleName: generationsTable.styleName,
          language: generationsTable.language,
        })
        .from(generationsTable)
        .where(
          and(
            eq(generationsTable.sessionId, req.sessionId),
            gte(generationsTable.createdAt, tenMinutesAgo)
          )
        )
        .orderBy(desc(generationsTable.createdAt))
        .limit(1);
      if (recent) {
        const updated = await db
          .update(notifySubscriptionsTable)
          .set({ generationId: recent.id, notifiedAt: new Date() })
          .where(
            and(
              eq(notifySubscriptionsTable.id, inserted.id),
              isNull(notifySubscriptionsTable.generationId)
            )
          )
          .returning({ id: notifySubscriptionsTable.id });
        if (updated.length > 0) {
          req.log.info(
            { generationId: recent.id, subscriptionId: inserted.id },
            "notify-me: back-linked subscription to recent generation (race recovery)"
          );
          const origin = getPublicOrigin(req);
          const shareUrl = `${origin}/api/share/${recent.id}`;
          const emailTitle = (recent.title ?? "").trim() || recent.styleName;
          void sendNotifyEmail({
            to: email,
            title: emailTitle,
            styleName: recent.styleName,
            shareUrl,
            language: recent.language,
            log: req.log,
          });
        }
      }
    } catch (err) {
      req.log.warn({ err }, "notify-me: back-link attempt failed (non-fatal)");
    }

    req.log.info({ emailDomain, subscriptionId: inserted.id }, "notify-me subscription captured");
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Failed to record notify-me subscription");
    res.status(500).json({ error: "internal_error", message: "Failed to record subscription" });
  }
});

// GET /api/itinerary/history
itineraryRouter.get("/itinerary/history", async (req, res) => {
  try {
    const records = await db
      .select()
      .from(generationsTable)
      .where(eq(generationsTable.sessionId, req.sessionId))
      .orderBy(desc(generationsTable.createdAt))
      .limit(20);

    res.json(
      records.map((r) => ({
        id: r.id,
        itinerary: r.itinerary,
        title: r.title,
        styleId: r.styleId,
        styleName: r.styleName,
        prompt: r.prompt,
        imageBase64: r.imageBase64,
        language: r.language,
        createdAt: r.createdAt.toISOString(),
      }))
    );
  } catch (err) {
    req.log.error(err, "Failed to get generation history");
    res.status(500).json({ error: "internal_error", message: "Failed to get history" });
  }
});

// PATCH /api/itinerary/history/:id
itineraryRouter.patch("/itinerary/history/:id", async (req, res) => {
  const id = req.params.id;
  if (!id || typeof id !== "string") {
    res.status(400).json({ error: "validation_error", message: "id required" });
    return;
  }
  const parsed = UpdateGenerationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", message: parsed.error.message });
    return;
  }
  const newTitle = parsed.data.title.trim();
  if (!newTitle) {
    res.status(400).json({ error: "validation_error", message: "title cannot be empty" });
    return;
  }
  try {
    const [updated] = await db
      .update(generationsTable)
      .set({ title: newTitle })
      .where(and(eq(generationsTable.id, id), eq(generationsTable.sessionId, req.sessionId)))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "not_found", message: "Generation not found" });
      return;
    }
    req.log.info({ id, newTitle }, "generation renamed");
    res.json({
      id: updated.id,
      itinerary: updated.itinerary,
      title: updated.title,
      styleId: updated.styleId,
      styleName: updated.styleName,
      prompt: updated.prompt,
      imageBase64: updated.imageBase64,
      language: updated.language,
      createdAt: updated.createdAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err, id }, "Failed to update generation");
    res.status(500).json({ error: "internal_error", message: "Failed to update generation" });
  }
});

// DELETE /api/itinerary/history/:id
itineraryRouter.delete("/itinerary/history/:id", async (req, res) => {
  const id = req.params.id;
  if (!id || typeof id !== "string") {
    res.status(400).json({ error: "validation_error", message: "id required" });
    return;
  }
  try {
    const result = await db
      .delete(generationsTable)
      .where(and(eq(generationsTable.id, id), eq(generationsTable.sessionId, req.sessionId)))
      .returning({ id: generationsTable.id });
    if (result.length === 0) {
      res.status(404).json({ error: "not_found", message: "Generation not found" });
      return;
    }
    req.log.info({ id }, "generation deleted");
    res.json({ id: result[0].id });
  } catch (err) {
    req.log.error({ err, id }, "Failed to delete generation");
    res.status(500).json({ error: "internal_error", message: "Failed to delete generation" });
  }
});

export default itineraryRouter;
