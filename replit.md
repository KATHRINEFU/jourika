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
- **AI**: gpt-image-1 via Replit AI Integrations (env: AI_INTEGRATIONS_OPENAI_BASE_URL, AI_INTEGRATIONS_OPENAI_API_KEY)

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

## Database

- Table: `generations` — stores id, itinerary, styleId, styleName, language, imageSize, imageBase64 (raw base64), prompt, createdAt
- Schema: `lib/db/src/schema/generations.ts`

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
