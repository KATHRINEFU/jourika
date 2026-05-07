import { pgTable, text, timestamp, uuid, index } from "drizzle-orm/pg-core";

export const notifySubscriptionsTable = pgTable(
  "notify_subscriptions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionId: text("session_id").notNull(),
    email: text("email").notNull(),
    generationId: uuid("generation_id"),
    notifiedAt: timestamp("notified_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
    pendingBySessionIdx: index("notify_pending_by_session_idx").on(
      t.sessionId,
      t.createdAt
    ),
  })
);

export type NotifySubscription = typeof notifySubscriptionsTable.$inferSelect;
