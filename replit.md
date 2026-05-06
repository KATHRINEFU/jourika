# Travel Itinerary Image Generator

## Overview

pnpm workspace monorepo — Travel itinerary illustrated map generator using gpt-image-1. Paste any travel itinerary and get a stunning illustrated map in 5 artistic styles.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild
- **AI**: image generation auto-routes — when `OPENAI_API_KEY` is set the image client calls OpenAI directly with `gpt-image-2` via the Images endpoint; otherwise it falls back to the Replit AI Integrations proxy with `gpt-image-1` (env: AI_INTEGRATIONS_OPENAI_BASE_URL, AI_INTEGRATIONS_OPENAI_API_KEY). The gpt-4o-mini place extractor always uses the proxy. **Quality** defaults to `"medium"` in `generateImageBuffer` — `"high"`/`auto` regularly takes 100–250 s per image; `"medium"` returns in 30–60 s with negligible visual loss for poster illustrations. The route logs `imageMs` after each call (alongside the existing `extractMs`/`geocodeMs`) so slow generations have a per-stage breakdown.

## Artifacts

| Artifact | Kind | Path | Package |
|---|---|---|---|
| API Server | api | `/api` | `@workspace/api-server` |
| Travel Viz Web | web | `/` | `@workspace/travel-viz` |
| Travel Viz Mobile | mobile | `/mobile/` | `@workspace/mobile` |

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

## API Routes

- `GET /api/itinerary/styles` — returns 5 illustration styles (anime, vintage, watercolor, isometric, Chinese ink)
- `POST /api/itinerary/generate` — generates illustrated map via gpt-image-1; body: `{ itinerary, styleId, language, imageSize }`
- `GET /api/itinerary/history` — returns last 20 generations from DB
- `PATCH /api/itinerary/history/:id` — updates a generation's title (body: `{title: string (1-120 chars)}`); returns the full record, 404 if not found
- `DELETE /api/itinerary/history/:id` — removes a generation row by id; returns `{id}` on success, 404 if not found
- `GET /api/share/:id` — public HTML landing page for X/Threads/FB crawlers. Renders `<meta property="og:image">` + `twitter:card=summary_large_image` so X embeds the map inline. Humans get an instant `<meta refresh>` + JS bounce to `/`. Validates `:id` is a uuid up-front (404 otherwise) so non-uuid scraper hits don't blow up the drizzle query. See `artifacts/api-server/src/routes/share.ts`.
- `GET /api/share/:id/image.png` — serves the raw PNG bytes for the share page's og:image. `Cache-Control: public, max-age=31536000, immutable` since the id is immutable.

## Social sharing

X's `/intent/post` web intent has no parameter for image attachments — the only reliable way to get the map into a posted tweet is via og:image on a public landing page. `ShareMenu` in `artifacts/travel-viz/src/components/journey-actions.tsx` builds `https://x.com/intent/post?text=…&url=${origin}/api/share/${id}`; X's crawler fetches that share page and renders a summary_large_image card with the PNG inline. Same trick for Threads. Instagram has no web composer so we still just download the PNG and toast the user. We deliberately do NOT use the Web Share API on desktop — it pops the macOS native share sheet instead of going to X, which the user found confusing. og:image cache caveat: X caches each share URL aggressively (~24h), but every generation has a fresh uuid so this only matters if a row is mutated (rename does not change the image, so it's fine).

## Journey actions (Share + "...")

Both the result image and every past-journey card render two hover-revealed icon buttons in the top-right corner via `artifacts/travel-viz/src/components/journey-actions.tsx`:

- **ShareMenu** — Share to X / Threads / Instagram. Each option triggers a same-doc anchor download of the PNG (since the image is base64-only, no public URL) and opens the platform's compose intent (`x.com/intent/post`, `threads.net/intent/post`) prefilled with the journey heading. Instagram has no compose URL — toast prompts the user to attach the downloaded file in the IG app. Custom inline SVG icons for X / Threads / Instagram (lucide doesn't ship Threads).
- **ActionsMenu** — Rename (toggles `editingTitleId` → inline `<InlineTitle>` input replaces the heading text; Enter/blur saves, Esc cancels), "Use this itinerary" (loads itinerary text back into the textarea + smooth-scrolls to top), Delete (existing flow). Both menus stop propagation so the parent enlarge/load button doesn't fire when the trigger is clicked.

Rename is **optimistic**: `handleSaveTitle` patches the history list via `queryClient.setQueryData(getGetGenerationHistoryQueryKey(), …)` and patches `currentResult.title` immediately, then fires the mutation. `useUpdateGeneration.onSuccess` re-applies the server payload via `setQueryData` (no `invalidateQueries` — that would trigger a refetch and flicker the freshly-painted title). On error it falls back to `invalidateQueries` to restore truth.

Clicking a past-journey card not only loads its image into the result panel but also calls `setItinerary(record.itinerary)` and `setSelectedStyleId(record.styleId)` (when the style still exists) so the user can tweak and re-generate immediately. The history-card title + meta now sit **outside** the click-target `<button>` so the inline rename input can take focus without bubbling a click that would re-load the journey. `currentResult` carries `itinerary: string` so Reuse works from the result panel as well as the history grid.

## Reveal screen (post-generation share moment)

After every successful generation `home.tsx` opens a full-screen cinematic `RevealScreen` (`artifacts/travel-viz/src/components/reveal-screen.tsx`) instead of just a success toast. Goal: an emotionally engaging "ta-da" moment that nudges the user to share immediately.

- Dark gradient backdrop (`#0B0B0F → #1A1A24`) with `backdrop-blur-2xl` and a soft radial vignette. Click the backdrop or press Esc to dismiss; body scroll is locked while open.
- Image reveal: framer-motion animation from `{opacity:0, scale:0.92, blur:8px}` → `{opacity:1, scale:1, blur:0}` over 600ms with `cubic-bezier(0.22,1,0.36,1)`. Image is preloaded via a hidden `Image()` before the animation runs so decode never fights the reveal.
- Sparkle overlay: 12 SVG four-pointed-star particles placed around the edges of the modal (never the center), animated with framer-motion (opacity 0→0.35→0, scale 0.4→1→0.6, slight rotation, staggered delays, `repeat: 1, repeatType: "reverse"`). Skipped Lottie/`lottie-react` to avoid adding a runtime dep + having to source/host a JSON asset — the framer-motion implementation looks the same and ships ~zero kb.
- Headline copy ("this is so you." / "want to share it?") fades in with a 300ms delay after the image; en + zh strings are hand-written, all other languages fall back to en via `REVEAL_LABELS[language] ?? REVEAL_LABELS.en`.
- Three glassmorphism action buttons stagger-slide in from below (80ms apart):
  - **Share as Story** — generates a 1080×1920 9:16 padded variant via `lib/image-variants.ts` (canvas drops the original onto the same dark gradient with a soft drop-shadow + matching rounded corners) and downloads it.
  - **Share as Post** — same flow but 1080×1080 1:1.
  - **Save** — downloads the original PNG.

The success toast that previously fired on generation completion was removed in favor of the reveal — they were redundant. The reveal stores its own `{imageBase64, filename}` snapshot so dismissing it doesn't depend on `currentResult` (which the user can swap by clicking a history card).

## Database

- Table: `generations` — stores id, itinerary, title (nullable), styleId, styleName, language, imageSize, imageBase64 (raw base64), prompt, geoContext, createdAt
- Table: `places` — geocoding cache keyed by `normalizedName`; stores lat/lng, bbox, country/region, googlePlaceId, hits, source
- Schema: `lib/db/src/schema/generations.ts`, `lib/db/src/schema/places.ts`

## Geographic Enrichment

The `/api/itinerary/generate` endpoint enriches every prompt with real geography before calling gpt-image-1:

1. **Extract** — gpt-4o-mini reads the user's itinerary and returns BOTH a short evocative trip `title` (2-6 words, in the itinerary's language — e.g. "Bay Area Adventure", "湾区三日游") AND structured stops (name, kind, day) as JSON. The title is persisted on the generation row and surfaced as `${styleName} · ${title}` in the past-journeys cards (web + mobile) and on the freshly-generated result heading. Legacy rows have `title=null` and fall back to just the style name.
2. **Geocode** — Each unique place is looked up in the `places` cache; misses fan out to Google Maps Geocoding API in parallel and are upserted.
3. **Build context** — A `GEOGRAPHIC LAYOUT` paragraph is appended to the image prompt: region label, total span, N/S/E/W envelope (named by extreme stops), and **per-day cluster summaries** when the itinerary has 2+ labeled days — each day lists its stops, its bbox span, its bearing+distance relative to the first day's anchor cluster (e.g. "Day 3 ~56km SE of Day 1"), and its target canvas region. Single-day or unlabeled itineraries fall back to a flat per-stop list (cap 16). Place names always use the user's `raw` text (e.g. "stanford university"), never the geocoder's formatted street address ("450 Jane Stanford Way"), since the image model can't reason geographically about street numbers it doesn't recognize.
4. **Outlier-aware framing** — `detectOutliers()` finds stops whose nearest-neighbor distance is >500km AND >10× the median nearest-neighbor distance (with a 100m duplicate-location guard so round-trip airport entries don't mask each other). It only commits to outlier framing when inliers are ≥75% of stops AND outliers collapse to ≤2 unique locations. Outliers (e.g., transcontinental flight endpoints like PEK on a SF Bay trip) are described as labeled inset arrows on the map edge instead of dragging the bbox/centroid into the ocean.
5. **Fail-soft** — Any pipeline error is logged and skipped; image generation still runs without geo context.

Code lives in `artifacts/api-server/src/lib/geo/` (`extract-places.ts`, `geocode.ts`, `build-context.ts`, `types.ts`). Required secret: `GOOGLE_MAPS_API_KEY`.

## Generated Client

- OpenAPI spec: `lib/api-spec/openapi.yaml`
- Generated hooks: `useGetStyles`, `useGenerateItineraryImage`, `useGetGenerationHistory`
- Generated at: `lib/api-client-react/src/generated/`
- Regenerate: `pnpm --filter @workspace/api-spec run codegen`

## Image Storage

- `imageBase64` stored in DB as raw base64 string (no `data:image/png;base64,` prefix)
- Clients construct full URI: `` `data:image/png;base64,${imageBase64}` ``

## Illustration Styles

1. **anime** — Anime + Realism (🎨)
2. **vintage** — Vintage Postcard (🗺️)
3. **watercolor** — Watercolor Sketch (🎨)
4. **isometric** — Isometric Map (🗺️)
5. **chinese-ink** — Chinese Ink Wash (🖌️)

## Web App (travel-viz)

- React + Vite + TypeScript
- Warm, adventurous "Wanderlust Maps" design
- Features: itinerary textarea, style grid selector, image size toggle (Landscape/Square/Portrait), EN/ZH language toggle, generate button, result image display with download, history gallery
- testIDs: `textarea-itinerary`, `button-generate`, `toggle-language`, `style-card-{id}`, `img-result`, `button-download`, `toggle-image-size`

## Mobile App (mobile)

- Expo + React Native + TypeScript
- Warm travel palette (primary: #e07b39, accent: #3d7ebf, navy background)
- Context: `LanguageContext` for EN/ZH toggle with AsyncStorage persistence
- `setBaseUrl` called at module level in `_layout.tsx` using `EXPO_PUBLIC_DOMAIN`
- testIDs: `textarea-itinerary`, `button-generate`, `toggle-language`, `style-card-{id}`, `img-result`, `button-download`, `toggle-image-size-{id}`

## Shared Libraries

- `@workspace/db` — Drizzle schema + PostgreSQL client
- `@workspace/api-spec` — OpenAPI spec + codegen
- `@workspace/api-zod` — Zod schemas (generated)
- `@workspace/api-client-react` — React Query hooks (generated)
- `@workspace/integrations-openai-ai-server` — OpenAI server-side client (image generation)
- `@workspace/integrations-openai-ai-react` — OpenAI React hooks

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
