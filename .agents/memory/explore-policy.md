---
name: Explore discovery policy
description: Prompt provenance and automatic-generation safeguards for Explore.
---
Autonomous Explore discoveries must remain X-sourced, but an admin may explicitly approve a prompt-only test result for the public gallery. Authored starter styles still must not appear as cards.

**Why:** The user approved prompt-only admin tests as public gallery entries while retaining the X attribution standard for X-based discoveries.

**How to apply:** Keep daily discovery limited to X provenance. Treat prompt-origin entries as a separate, explicitly approved origin, with no invented source link or X attribution; omit the original-art pane and only show entries after passing checks and admin approval. Keep original post engagement separate from the author's prompt-reply link.

An explicitly requested one-time starter-gallery generation batch or manual discovery test is separate from autonomous daily X discovery. Reopening the gallery, restarting, or publishing must reuse saved results, not regenerate them.

**Why:** The user requested one image per curated style and explicitly wants paid development-test results saved for production reuse. The daily discovery budget protects ongoing automated spending. These are separate scopes, not permission for an unbounded recurring batch.

**How to apply:** Require explicit bounded authorization for extra manual image attempts. If the user explicitly authorizes an extra run despite an exhausted daily budget, treat it as a bounded manual exception, including its research calls, rather than a permanent change to automation limits. Never erase spent counters. Preserve evidence, object-storage references, and spent-call ledgers when transferring results. Import Explore data additively, except for explicitly approved replacements matching the exact old image/prompt revision; never overwrite newer production edits or lower counters. Schema synchronization belongs to Publish, not custom production DDL.

Autonomous sample generation must cap paid attempts, including failures, and use a durable cross-instance claim. Admin-only discovery recovery may retry failed or incomplete runs only before any paid image attempts, within existing retry/cooldown limits, and while daily research budget remains; never reset spent counters.

**Why:** Public traffic, restarts, and multiple server instances must not multiply a once-daily generation budget.

**How to apply:** Do not replace the daily database claim with an in-memory flag or enable automatic image retries when expanding Explore. A malformed AI adaptation response may get one explicitly budgeted repair request; if it remains invalid, skip that candidate without starting image generation.

Do not silently change the main website's publishing compute type to guarantee background scheduling.

**Why:** Always-on computing changes the operating cost and behavior of the existing website. Autoscale catch-up is not the same as a guaranteed idle-time daily job.

**How to apply:** Explain the distinction and obtain the user's publishing choice before enabling always-on computing or moving the daily worker to a separate scheduled environment.

Keep Explore gallery styles in a separate section from the default presets in the itinerary generator.

**Why:** The user explicitly requested that the gallery not be mixed into the default style collection.

**How to apply:** Preserve the existing presets and group curated/X-discovered styles separately, while allowing a single selected style from either group to drive generation.

Treat style popularity, published-prompt availability, and map suitability as separate evidence gates. Do not retroactively call older discoveries or curated samples trends.

**Why:** The user approved evidence-led discovery rather than a leaderboard of high-engagement posts. A viral single post does not establish multi-creator adoption; missing collection history must not be replaced by inferred growth.

**How to apply:** Label uncertainty honestly, keep prompt-less observations separate from reusable styles, and describe generated-map review as AI-assisted screening rather than human approval or verified cartographic accuracy.

Source-style fidelity is a product requirement, not satisfied merely by a valid source link and a readable map.

**Why:** The user flagged the earlier three X-based samples as visually unrelated to the source prompts. Subject-specific, video-only, and reference-photo-dependent prompts cannot be mechanically turned into generic maps and called faithful adaptations.

**How to apply:** Preserve defining materials and composition, reject unsuitable sources, and do not invent itinerary days or stops. Prefer the original artwork as a style-only visual reference for gallery renders; replace its subject rather than copying it, and preserve native canvas proportions. Compare against the actual source visual treatment before claiming fidelity. Keep older unverified samples explicitly experimental.

Keep text-only prompt revisions separate from published sample/prompt pairs until a replacement image is approved.

**Why:** A newly improved prompt did not generate the existing thumbnail. Replacing only the displayed prompt would falsely imply that the old sample demonstrates the revision.

**How to apply:** Save and share revisions as drafts with their changes and limitations. Keep source-subject quotations in provenance, not executable map instructions, where they can conflict with the adapted subject.

For torn-paper maps, an enlarged central horizontal reveal containing the full itinerary is an accepted adaptation of the narrow portrait opening.

**Why:** The user explicitly approved the generated result retaining torn fibers, paper shadows, white margins and a complete readable map.

**How to apply:** Preserve the prominent central reveal rather than reducing the motif to a distressed border. Disclose the enlarged opening; do not claim it preserves the original portrait proportions.

Show only eight source-to-map pairs on the homepage, with fresh ranked selections first. Keep earlier approved pairs in the full Explore gallery.

**Why:** The user requested eight current styles on the homepage, then clarified that the old ones can stay in the full gallery. Each comparison must still show actual source artwork and the corresponding generated itinerary image.

**How to apply:** Preserve original image attribution and save both images durably. Limit only the homepage selection, not the full gallery. Do not fill slots with legacy unpaired samples or unrelated source art. Compare actual source and generated images, not only prompt text. Keep default presets separate and unchanged.

Daily discovery should finish source-to-map pairing automatically when a sample passes all required checks; a separate manual gallery batch is not a required publication step.

**Why:** The user asked to fix successful daily-generated maps being hidden because only the separate gallery workflow completed their original-to-map pairs.

**How to apply:** Require the actual screened source artwork, durable copies of both images, and an actual image-to-image fidelity review before publishing. Keep provenance, quality and daily call limits intact. Reuse an existing paid map for pairing repairs rather than regenerating it; a previously passed text-only style check is not sufficient pair approval.

Allow useful X-sourced variants within a previously published style family; catalogue novelty and literal adaptation-feature wording are advisory, not publication requirements.

**Why:** The user explicitly asked to loosen validation after finding multiple suitable examples on X that the pipeline was rejecting. A technique/palette family is not a unique artwork, and transferable media are not a closed catalogue.

**How to apply:** Accept new named or mixed-media techniques and paraphrased, meaningful art direction. Keep exact-source deduplication, verbatim published-prompt attribution, safety, complete readable maps and actual source-to-map fidelity mandatory. Supplying the original artwork as a style reference does not supply any additional missing identity photo or editing input. Keep request and paid-image caps unchanged.
