# Jourika

**Jourika** generates illustrated maps from travel itineraries using AI, offering five artistic styles.

## Deploy (Railway + Neon + Cloudflare R2)

- **Hosting:** Railway, one service. `railway.json` runs `pnpm run build:railway` (builds the website + API) and `pnpm run start`. Express serves `/api` and the built website on the same URL.
- **Database:** Neon Postgres. Create tables with `DATABASE_URL="$DATABASE_URL_UNPOOLED" pnpm --filter @workspace/db run push`; the app itself uses the pooled `DATABASE_URL`.
- **Explore images:** Cloudflare R2 bucket (`R2_*` variables).
- **Email:** Resend only. Railway Hobby blocks SMTP, so leave `GMAIL_*` unset there.
- **First deploy:** run `pnpm --filter @workspace/api-server run explore:curated` once to generate the eight curated Explore samples.

## Run & Operate

- `pnpm run typecheck` — Type-check all packages.
- `pnpm run build` — Type-check and build all packages.
- `pnpm --filter @workspace/api-spec run codegen` — Regenerate API hooks and Zod schemas.
- `pnpm --filter @workspace/db run push` — Push database schema changes (development only).
- `pnpm --filter @workspace/api-server run test:explore` — Check Explore budgeting, daily claims, and prompt provenance.
- `pnpm --filter @workspace/api-server run explore:daily` — Run the standalone daily Explore worker after building the API.
- `pnpm --filter @workspace/api-server run explore:curated` — Explicit one-time setup of eight curated samples; completed/attempted samples are not regenerated.

**Environment variables:** see `.env.example` (copy them into Railway → Variables). Locally, Neon's `.env.local` holds `DATABASE_URL`.

## Stack

- **Monorepo**: pnpm workspaces
- **Node.js**: 24
- **TypeScript**: 5.9
- **API**: Express 5
- **Database**: PostgreSQL, Drizzle ORM
- **Validation**: Zod (v4), `drizzle-zod`
- **API Codegen**: Orval (from OpenAPI spec)
- **Build Tool**: esbuild
- **AI**: GPT Image via your own `OPENAI_API_KEY`, `gpt-4o-mini` (place extraction).

## Where things live

- **API Server**: `/api` (`@workspace/api-server`)
- **Web App**: `/` (`@workspace/travel-viz`)
- **Mobile App**: `/mobile/` (`@workspace/mobile`)
- **DB Schema**: `lib/db/src/schema/generations.ts`, `lib/db/src/schema/places.ts`
- **OpenAPI Spec**: `lib/api-spec/openapi.yaml`
- **Generated API Client**: `lib/api-client-react/src/generated/`
- **Geographic Enrichment Logic**: `artifacts/api-server/src/lib/geo/`

## Architecture decisions

- **Optimistic UI Updates**: Rename and delete operations in both web and mobile apps are optimistically updated in the UI before server confirmation to enhance responsiveness.
- **Dedicated Share Pages**: For social media (X, Threads), a public HTML landing page (`/api/share/:id`) is used to leverage `og:image` and `twitter:card` for inline image embeds, as direct image attachments are not universally supported via web intents.
- **Cinematic Reveal Screen**: Post-generation, a full-screen "Reveal Screen" is presented instead of a simple toast, creating an engaging user experience and encouraging immediate sharing.
- **Robust Geographic Enrichment**: The image generation prompt is enriched with real-world geographic data, including outlier detection for improved map framing, with graceful degradation on errors.
- **Client-side Image Storage**: Raw base64 image data is stored directly in the database, and clients construct the full URI, avoiding external image storage services.

## Product

- Generate illustrated maps from travel itineraries in 5 artistic styles.
- Support for multiple illustration styles: Anime, Vintage Postcard, Watercolor Sketch, Isometric Map, Chinese Ink Wash.
- Ability to generate maps in various aspect ratios (Landscape, Square, Portrait).
- History gallery to review and manage past generations (rename, reuse, delete).
- Integrated social sharing features for X, Threads, Instagram, and direct image download.
- Mobile-specific features including native share sheets and haptic feedback.
- Multilingual support for English and Chinese.
- Explore at `/explore` has a selectable collection of eight Jourika-authored starter styles alongside X-discovered styles. Curated prompts are clearly labeled and have no fabricated X attribution or engagement. Published cards link to the generator with the selected style; the server resolves the stored adapted prompt. All sample images use the shared Kyoto itinerary and are stored in Cloudflare R2.
- Existing curated sample objects are registered on API startup when catalogue metadata is missing (for example, in a separate published database), without paid generation. Itinerary drafts persist in tab-local session storage while users browse Explore and select styles.
- Explore admin at `/api/admin/explore` uses the existing admin login. The UTC-day refresh allows up to three image attempts, including failures, with no image retries. X access errors before any image attempt can be manually retried twice, after a 60-second cooldown.
- Daily checks run while the API is awake, with catch-up when Explore is requested. On Railway the server is always on, so the daily check runs on schedule.

## Gotchas

- **Image Generation Quality**: The default quality is "medium" for faster generation times (30-60s). "High"/"auto" can take significantly longer (100-250s).
- **X og:image Cache**: X caches share URLs aggressively (~24h). This is generally fine as each generation gets a fresh UUID, but changes to an image *after* generation might not reflect immediately on X.
- **Mobile Web Share API**: The Web Share API is deliberately *not* used on desktop to avoid popping the native macOS share sheet, which users found confusing for sharing to X.
- **Geo Enrichment Failures**: Geographic enrichment steps are fail-soft; image generation will proceed without geo context if any step encounters an error.
- **Resend "Notify me" Sender**: Notification emails send from `onboarding@resend.dev` by default. Resend's sandbox restriction means that until a custom sending domain is verified in the Resend dashboard, deliveries only succeed to the email address that owns the Resend account. Verify a domain and set `RESEND_FROM` (e.g. `Jourika <hello@jourika.com>`) to send to anyone. Send failures are logged and never block generation.

## Pointers

- [Drizzle ORM Documentation](https://orm.drizzle.team/docs/overview)
- [Zod Documentation](https://zod.dev/)
- [Orval Documentation](https://orval.dev/)
- [OpenAI Image Generation API](https://platform.openai.com/docs/api-reference/images)
- [Google Maps Geocoding API](https://developers.google.com/maps/documentation/geocoding/overview)
- [Framer Motion Documentation](https://www.framer.com/motion/)
- [Expo Documentation](https://docs.expo.dev/)