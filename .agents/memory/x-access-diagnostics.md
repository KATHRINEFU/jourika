---
name: X access diagnostics
description: Interpret X enrollment errors without repeatedly prescribing token regeneration or Project setup.
---
Do not treat X's `client-not-enrolled` error as proof that an App is outside a Project.

**Why:** The API returned the standard "attach App to a Project" text even after the user showed the App inside a Project. The same response separately required an "Appropriate Level of API Access."

**How to apply:** Check the complete safe error fields, the selected connection, and the provider's API access/enrollment status. A Project screenshot confirms association but does not confirm that the proxy credential belongs to that App. Never inspect token values or repeatedly request regeneration without new evidence.

Distinguish an App's name from its parent Project and that Project's access plan.

**Why:** A legacy Free Project contained the App while a newly created, similarly named Pay Per Use Project had zero connected Apps. Creating the new Project alone did not establish that existing App credentials used its access.

**How to apply:** Confirm the intended App is connected to the intended access-enabled Project before updating the saved connection. Do not assume migration between Projects is supported; use the available association controls or create an App within the intended Project.

When X's Project Access UI offers moving an existing App and explicitly says its keys work across connected Projects, test the saved credential after the move before requesting token regeneration.

**Why:** Moving the App to Pay Per Use with the same saved credential changed the rejection from enrollment/access denial to `402 credits depleted`. Token regeneration was not necessary to reach the new Project's billing check.

**How to apply:** Treat `402 credits depleted` as the current billing blocker, not as another callback or token setup failure. Obtain the user's funding decision; do not add credits or make repeated paid requests automatically.

Distinguish deployment identity failures from X credential failures, and do not assume a newer connector client inherits existing connections.

**Why:** The legacy X connection was visible through the v2 SDK but not through v3 discovery. Production failed while minting a Replit deployment identity, before reaching X; the newer SDK retained that legacy identity path. Neither token regeneration nor a package upgrade alone establishes that production authentication works.

**How to apply:** Check safe connection metadata and the production error stage. Never forward raw renewal credentials or copy connector tokens into app code to bypass identity checks. If a direct X API connection is needed, obtain its bearer token through the secure Secrets flow and verify it separately before claiming production is fixed.
