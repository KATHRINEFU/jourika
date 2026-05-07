import { Router } from "express";
import { db, feedbackTable } from "@workspace/db";
import { SubmitFeedbackBody } from "@workspace/api-zod";

const feedbackRouter = Router();

// POST /api/feedback — capture free-form user feedback
feedbackRouter.post("/feedback", async (req, res) => {
  const parsed = SubmitFeedbackBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", message: parsed.error.message });
    return;
  }
  const { message, email, page } = parsed.data;
  const userAgent = typeof req.headers["user-agent"] === "string" ? req.headers["user-agent"] : null;

  try {
    const [row] = await db
      .insert(feedbackTable)
      .values({
        message: message.trim(),
        email: email?.trim() || null,
        page: page?.trim() || null,
        userAgent,
      })
      .returning({ id: feedbackTable.id });
    req.log.info(
      { feedbackId: row.id, hasEmail: !!email, page, chars: message.length },
      "user feedback received"
    );
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Failed to persist feedback");
    res.status(500).json({ error: "internal_error", message: "Couldn't save your feedback. Please try again." });
  }
});

export default feedbackRouter;
