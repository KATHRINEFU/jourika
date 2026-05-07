import { pgTable, text, timestamp, uuid, index } from "drizzle-orm/pg-core";

export const feedbackTable = pgTable(
  "feedback",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    message: text("message").notNull(),
    email: text("email"),
    page: text("page"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
    createdAtIdx: index("feedback_created_at_idx").on(t.createdAt),
  })
);

export type Feedback = typeof feedbackTable.$inferSelect;
