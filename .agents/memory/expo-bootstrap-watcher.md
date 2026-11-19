---
name: Expo watcher during artifact bootstrap
description: Metro can exit while workspace installs or Vite optimization replace temporary directories.
---
A workspace package installation or Vite dependency optimization can make a running Expo Metro watcher exit with ENOENT on a temporary dependency directory.

**Why:** Artifact bootstrap renamed a temporary dependency directory while Metro was watching it. Starting Vite services alongside Metro also removed a `deps_temp_*` directory during dependency optimization. In both cases the mobile app recovered once the other services settled.

**How to apply:** If Metro exits on a temporary install or Vite cache directory, let installation and Vite optimization settle, then restart the existing mobile workflow once. Start Metro last after workspace-wide dependency updates. Do not change Expo dependencies or app code for this transient failure.
