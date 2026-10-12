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
