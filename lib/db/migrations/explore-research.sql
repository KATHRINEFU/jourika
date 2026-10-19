-- Additive release migration for evidence-led Explore discovery.
-- Development is already synchronized through drizzle-kit push.
-- Apply to the target database through an explicitly approved release step
-- before publishing code that reads these fields. Not executed at app startup.
BEGIN;

ALTER TABLE explore_styles ADD COLUMN IF NOT EXISTS evidence jsonb;
ALTER TABLE explore_runs ADD COLUMN IF NOT EXISTS x_requests integer NOT NULL DEFAULT 0;
ALTER TABLE explore_runs ADD COLUMN IF NOT EXISTS search_requests integer NOT NULL DEFAULT 0;
ALTER TABLE explore_runs ADD COLUMN IF NOT EXISTS analysis_requests integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS explore_observations (
  post_id text PRIMARY KEY,
  style_key text NOT NULL,
  observed_at timestamp with time zone NOT NULL DEFAULT now(),
  evidence jsonb NOT NULL
);

COMMIT;
