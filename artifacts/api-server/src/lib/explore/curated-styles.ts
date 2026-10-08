// Jourika-authored starter prompts, NOT retrieved X prompts or verified trends.
// Keep provenance explicit even when live discovery is unavailable.
const MAP_RULES = `Create an illustrated travel itinerary MAP for the user's destination, never a portrait, movie still or single landscape scene. Use a north-up, top-down or lightly tilted aerial map. Preserve all listed stops, their true north/south/east/west relationships, and the order of each day's visits. Connect stops with distinct colored daily routes, numbered stop markers, a small day legend, and concise readable place names. Illustrate each landmark in the chosen visual treatment. Food stops use recognizable regional dish icons. Keep ornament away from labels and routes. Use a clear trip title with the smaller subtitle "Made by Jourika". Adapt to any destination and itinerary; never insert unrequested stops. Geographic clarity and readable text take priority over artistic decoration. No recognizable franchise characters, studio logos, signatures or watermarks.`;

export const CURATED_STYLES = [
  {
    slug: "ghibli",
    title: "Ghibli-inspired",
    description: "Soft hand-painted animation scenery, warm sunlight, lush greenery, and a gentle storybook atmosphere.",
    art: "A Ghibli-inspired hand-painted Japanese animation look, expressed through watercolor-and-gouache backgrounds, softly outlined miniature landmarks, luminous green foliage, warm golden sunlight, airy clouds, and delicate architectural detail. Make a whimsical map with tiny original traveler figures only as secondary accents. Keep the destination's real geography visible and routes readable; do not imitate a film scene or use existing characters.",
  },
  {
    slug: "pixar-3d",
    title: "Pixar-style 3D",
    description: "Rounded 3D landmarks, polished materials, cinematic lighting, and a playful miniature-world feel.",
    art: "A Pixar-style polished 3D animated travel-map diorama. Render rounded miniature buildings and landmarks with finely crafted materials, smooth bevels, warm cinematic lighting, soft global illumination and ambient occlusion. Use playful saturated colors and convincing depth while retaining a map-like aerial view. Raised route ribbons and dimensional numbered pins remain clear. Use original architecture and decorative figures, no franchise characters or studio logos.",
  },
  {
    slug: "watercolor",
    title: "Watercolor",
    description: "Transparent washes, soft pigment blooms, ink-drawn landmarks, and textured cotton paper.",
    art: "A delicate watercolor travel itinerary map on warm textured cotton paper. Use translucent layered pigment washes, soft wet-on-wet edges, subtle color blooms, restrained pencil and fine waterproof-ink landmark outlines. Rivers and parks are pale blue and sage washes. Miniature landmarks have expressive hand-painted detail. Keep labels crisp and dark, and give each day's route a distinct readable color without losing the airy, graceful watercolor character.",
  },
  {
    slug: "ukiyo-e",
    title: "Ukiyo-e woodblock",
    description: "Bold carved outlines, flat indigo and vermilion shapes, paper grain, and traditional print textures.",
    art: "An ukiyo-e-inspired Japanese woodblock-print itinerary map. Use bold carved contour lines, flat bounded shapes, indigo and muted vermilion with ochre and cream, subtle woodgrain and washi-paper texture, and restrained bokashi gradients. Rivers, mountains, foliage and local architecture use elegant stylized print motifs appropriate to the actual destination. Frame the complete north-up travel map with a discreet ornamental border. Labels and colored daily routes must be clearly distinguishable from the print texture.",
  },
  {
    slug: "cyberpunk",
    title: "Cyberpunk",
    description: "Neon cyan and magenta routes, luminous city details, dark streets, and futuristic signage.",
    art: "A cyberpunk illustrated itinerary map, viewed from above as a stylized nighttime city atlas. Use a deep navy and charcoal base, luminous cyan, magenta and amber accents, rain-slick miniature streets and holographic numbered route pins. Preserve recognizable real landmarks rather than turning every destination into a fictional megacity. Neon daily routes trace the actual stop order. Labels use clean, high-contrast typography on dark plates. Glowing decorative elements stay away from text and stop markers.",
  },
  {
    slug: "oil-painting",
    title: "Oil painting",
    description: "Rich oil pigments, visible impasto strokes, warm light, and painterly miniature landmarks.",
    art: "An oil-painted illustrated travel itinerary map on fine canvas. Use rich layered pigments, visible bristlework, subtle impasto highlights, warm luminous lighting and expressive painterly miniature landmarks. Balance ochre, terracotta, forest green and deep blue while adapting to the destination. Maintain a north-up aerial map composition; this is a painted atlas, not an eye-level landscape. Paint daily routes with clean distinct strokes, and place crisp numbered stop markers and legible labels over quiet areas.",
  },
  {
    slug: "pixel-art",
    title: "Pixel art",
    description: "Crisp retro-game tiles, miniature sprite landmarks, a limited palette, and colorful quest-like routes.",
    art: "A crisp retro pixel-art travel itinerary world map. Use deliberate square pixels, a cohesive limited 32-color palette, clean tile-based terrain, small original landmark sprites and carefully controlled dithering. Preserve the destination's relative geographic layout and map all actual itinerary stops. Each day's route is a different bright pixel path with numbered stop badges. Add a compact pixel-style legend and a crisp readable title. Labels must remain readable at poster scale; no blur, smooth gradients, copied video-game characters or game logos.",
  },
  {
    slug: "paper-cut",
    title: "Paper-cut diorama",
    description: "Layered colored paper, soft dimensional shadows, sculpted landmarks, and tactile route ribbons.",
    art: "A layered paper-cut travel itinerary map photographed as a carefully crafted miniature diorama. Use matte colored cardstock, clean cut edges, stacked paper contours for terrain, softly raised landmarks, subtle cast shadows and warm studio light. Rivers and parks are recessed paper layers. Give every day a different paper route ribbon and numbered pin, following the real stop order. Maintain a complete north-up map with generous spacing for crisp printed place labels, a title and a small legend. Do not arrange stops in an arbitrary collage.",
  },
] as const;

export function curatedPrompt(style: typeof CURATED_STYLES[number]) {
  return `${MAP_RULES}\n\nVISUAL TREATMENT:\n${style.art}`;
}
