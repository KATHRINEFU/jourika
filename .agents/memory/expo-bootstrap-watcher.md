---
name: Expo watcher during artifact bootstrap
description: A running Metro watcher can exit while another artifact installs workspace packages.
---
A new artifact's package installation can make a running Expo Metro watcher exit with ENOENT on a temporary dependency directory.

**Why:** Video artifact bootstrap renamed a temporary react-spring dependency directory while Metro was watching it. The existing mobile app recovered after one workflow restart once installation finished.

**How to apply:** If Metro exits on a dependency path ending in a temporary install suffix during artifact creation, let installation settle and restart the existing mobile workflow once. Do not change Expo dependencies or app code for this transient failure.
