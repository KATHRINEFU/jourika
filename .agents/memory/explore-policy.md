---
name: Explore discovery policy
description: Prompt provenance and automatic-generation safeguards for Explore.
---
X-discovered Explore styles must be adapted from prompts actually published by creators, not prompts guessed from images. A separately labeled Jourika-authored starter collection is allowed.

**Why:** X attribution promises a transparent original-to-travel-map adaptation. The user also requested a usable gallery of familiar visual looks; authored starter prompts must not be misrepresented as retrieved or currently trending X prompts.

**How to apply:** Skip inaccessible or prompt-less X posts rather than inventing sources. Keep original post engagement separate from the author's prompt-reply link. Curated cards must have explicit provenance and no invented X sources or metrics.

An explicitly requested one-time starter-gallery generation batch or manual discovery test is separate from autonomous daily X discovery. Reopening the gallery, restarting, or publishing must reuse saved results, not regenerate them.

**Why:** The user requested one image per curated style and explicitly wants paid development-test results saved for production reuse. The daily discovery budget protects ongoing automated spending. These are separate scopes, not permission for an unbounded recurring batch.

**How to apply:** Require explicit bounded authorization for extra manual image attempts. Preserve evidence, object-storage references, and spent-call ledgers when transferring results. Import Explore data additively without overwriting existing production records or lowering counters. Schema synchronization belongs to Publish, not custom production DDL.

Autonomous sample generation must cap paid attempts, including failures, and use a durable cross-instance claim. Recovery from a provider-access failure may retry discovery only before any paid image attempts.

**Why:** Public traffic, restarts, and multiple server instances must not multiply a once-daily generation budget.

**How to apply:** Do not replace the daily database claim with an in-memory flag or enable automatic image retries when expanding Explore.

Do not silently change the main website's publishing compute type to guarantee background scheduling.

**Why:** Always-on computing changes the operating cost and behavior of the existing website. Autoscale catch-up is not the same as a guaranteed idle-time daily job.

**How to apply:** Explain the distinction and obtain the user's publishing choice before enabling always-on computing or moving the daily worker to a separate scheduled environment.

Keep Explore gallery styles in a separate section from the default presets in the itinerary generator.

**Why:** The user explicitly requested that the gallery not be mixed into the default style collection.

**How to apply:** Preserve the existing presets and group curated/X-discovered styles separately, while allowing a single selected style from either group to drive generation.

Treat style popularity, published-prompt availability, and map suitability as separate evidence gates. Do not retroactively call older discoveries or curated samples trends.

**Why:** The user approved evidence-led discovery rather than a leaderboard of high-engagement posts. A viral single post does not establish multi-creator adoption; missing collection history must not be replaced by inferred growth.

**How to apply:** Label uncertainty honestly, keep prompt-less observations separate from reusable styles, and describe generated-map review as AI-assisted screening rather than human approval or verified cartographic accuracy.
