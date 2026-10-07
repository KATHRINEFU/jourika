---
name: Explore discovery policy
description: Prompt provenance and automatic-generation safeguards for Explore.
---
Explore is for styles adapted from prompts actually published by creators, not prompts guessed from images.

**Why:** The feature promises source attribution and a transparent original-to-travel-map adaptation. A plausible reconstruction would misrepresent the creator's published instructions.

**How to apply:** Skip inaccessible or prompt-less posts rather than inventing source prompts. Keep original post engagement attribution separate from the author's prompt-reply link.

Autonomous sample generation must cap paid attempts, including failures, and use a durable cross-instance claim. Recovery from a provider-access failure may retry discovery only before any paid image attempts.

**Why:** Public traffic, restarts, and multiple server instances must not multiply a once-daily generation budget.

**How to apply:** Do not replace the daily database claim with an in-memory flag or enable automatic image retries when expanding Explore.

Do not silently change the main website's publishing compute type to guarantee background scheduling.

**Why:** Always-on computing changes the operating cost and behavior of the existing website. Autoscale catch-up is not the same as a guaranteed idle-time daily job.

**How to apply:** Explain the distinction and obtain the user's publishing choice before enabling always-on computing or moving the daily worker to a separate scheduled environment.
