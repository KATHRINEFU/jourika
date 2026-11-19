# Dependency compatibility patches

Security fixes are selected in `pnpm-workspace.yaml` and locked in
`pnpm-lock.yaml`. Keep the Expo 54 / React Native 0.81 SDK pairing; a native SDK
migration is not required to update these JavaScript dependencies.

Two upstream callers require small adaptations:

- **Metro 0.83.3 / image-size 2**: buffer decoding is unchanged, but file-path
  decoding moved to the asynchronous `image-size/fromFile` entry point. The
  patch retains both the buffer (including ZIP-backed asset) and file paths.
- **query-string 7 / decode-uri-component 0.5**: the patched decoder is ESM.
  The caller must use its default export. This works with Metro and the
  project's Node 24 runtime.

The scoped overrides also update Expo's glob/minimatch, ngrok's UUID, Expo's
pinned PostCSS, and typography's selector parser. Older glob/minimatch majors
used by unrelated legacy callers are deliberately not replaced globally.

React type versions are shared through the catalog and aligned with React 19.1
and Expo 54. TanStack Query has an optional React-types peer: allowing mobile and
the shared API client to resolve different type versions creates separate
runtime Query contexts, even with identical React Query version numbers.

pnpm applies the patches during ordinary and frozen installs. Do not remove an
override or a patch just to resolve installation conflicts. When upgrading its
parent package, check whether upstream adopted the new API, then remove the
obsolete patch and override together.

Run `pnpm test:dependencies` for offline compatibility checks of URI decoding,
Metro buffer/file image parsing, glob matching and cancellation, ngrok UUIDs,
mail composition, generated validators, and generated HTTP requests. Also run
`pnpm typecheck`, `pnpm --filter @workspace/api-server test:explore`, API codegen,
the web builds, mobile JavaScript exports, and a fresh dependency security scan.
These checks do not send mail, generate paid images, or validate native store builds.
