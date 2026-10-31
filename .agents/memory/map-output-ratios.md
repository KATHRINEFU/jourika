---
name: Map output ratios
description: Preserve map content when introducing new output aspect ratios.
---
Use native image generation dimensions for new map size options rather than cropping a completed map.

Only offer 1:1, 3:4, and 4:3 for new map outputs. Keep existing gallery images unchanged.

**Why:** The user explicitly restricted output sizes to these three ratios after the X gallery refresh.

**Why:** Cropping can remove itinerary stops, labels, or geographic anchors, making a visually correct ratio an incomplete travel map.

**How to apply:** Check the active image model's documented dimension constraints when adding ratios. Do not silently substitute a different ratio if a provider cannot support it.