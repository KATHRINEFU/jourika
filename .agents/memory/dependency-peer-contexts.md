---
name: Dependency peers and shared React contexts
description: Type-only peer differences can duplicate runtime contexts across pnpm workspace consumers.
---
Keep React type versions aligned across the mobile app, web apps, and shared clients when they consume shared React contexts.

**Why:** A TanStack Query update introduced an optional React-types peer. pnpm then instantiated the same runtime package separately for mobile and the shared client because their type versions differed. Both native exports compiled, but the mobile UI reported a missing QueryClient provider.

**How to apply:** After context-owning dependency upgrades, compare resolved package paths from provider and consumer packages, not only their version numbers. Check the rendered app as well as builds. Prefer an SDK-compatible shared type catalog over globally forcing runtime modules through bundler aliases.
