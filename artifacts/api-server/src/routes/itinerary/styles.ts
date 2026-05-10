export type StyleTranslation = { name: string; description: string };

export type Style = {
  id: string;
  promptSuffix: string;
  previewEmoji: string;
  translations: Record<string, StyleTranslation>;
};

export const STYLES: Style[] = [
  {
    id: "kawaii-sticker",
    previewEmoji: "🧁",
    promptSuffix:
      "Style: cute kawaii sticker-style travel map with playful, pastel aesthetics. Composition: flat, top-down map with a soft, rounded layout and lots of breathing space. Color system: pastel palette; assign a soft distinct color to each day (e.g. Day 1 peach, Day 2 mint, Day 3 lavender, Day 4 baby blue, Day 5 butter yellow) and include a cute legend. Geography: loosely preserve relative direction and spacing, but prioritize clarity and cuteness over realism. Routes: rounded, bubbly paths connecting stops, with dotted or dashed candy-like lines. Landmarks: simplified into adorable sticker icons with faces or expressions. Details: decorative elements like stars, hearts, sparkles, clouds, and tiny characters. Labels: rounded, friendly fonts or handwritten bubble text. Background: soft gradient or lightly textured pastel surface. Overall mood: cheerful, cozy, highly shareable, like a cute planner or sticker sheet. Constraints: keep layout clean, avoid overcrowding, ensure stops and routes remain easy to follow.",
    translations: {
      en: { name: "Kawaii Stickers", description: "Cute pastel sticker-style map with rounded routes, smiling landmarks, and playful planner aesthetics." },
      zh: { name: "可爱贴纸", description: "可爱的粉彩贴纸风格地图，圆润的路线、笑脸地标和俏皮的手账美学。" },
      es: { name: "Pegatinas Kawaii", description: "Lindo mapa estilo pegatina pastel con rutas redondeadas, monumentos sonrientes y estética de planner juguetona." },
      fr: { name: "Stickers Kawaii", description: "Mignonne carte style autocollant pastel avec itinéraires arrondis, monuments souriants et esthétique planner ludique." },
      de: { name: "Kawaii-Sticker", description: "Süße Sticker-Karte in Pastellfarben mit runden Routen, lächelnden Wahrzeichen und verspielter Planner-Ästhetik." },
      ja: { name: "カワイイステッカー", description: "丸みのあるルート、笑顔のランドマーク、遊び心のある手帳のような美学を持つ、可愛いパステルステッカー風の地図。" },
      ko: { name: "카와이 스티커", description: "둥근 경로, 웃는 랜드마크, 장난기 가득한 플래너 미학이 담긴 귀여운 파스텔 스티커 스타일 지도." },
      pt: { name: "Adesivos Kawaii", description: "Mapa fofo estilo adesivo pastel com rotas arredondadas, marcos sorridentes e estética de planner divertida." },
      it: { name: "Adesivi Kawaii", description: "Carina mappa in stile adesivo pastello con percorsi arrotondati, monumenti sorridenti ed estetica da planner giocosa." },
      ar: { name: "ملصقات كاواي", description: "خريطة لطيفة بأسلوب الملصقات الباستيل مع مسارات دائرية ومعالم مبتسمة وجماليات مخطط مرحة." },
    },
  },
  {
    id: "isometric-pixel",
    previewEmoji: "🗺️",
    promptSuffix:
      "Style: isometric pixel-art travel map with a clean game-like interface. Composition: 3D isometric grid layout with consistent perspective across all elements. Rendering: crisp pixel-art blocks, bright flat colors, sharp edges. Landmarks: simplified into small isometric structures. Routes: glowing neon paths connecting stops. UI elements: floating location pins with labels, compact info cards for each stop with icons and short tips. Background: subtle grid or terrain pattern. Overall mood: playful, gamified, highly readable. Constraints: clean spacing, avoid visual clutter, ensure labels remain legible.",
    translations: {
      en: { name: "Isometric Map", description: "Clean isometric 3D map with pixel-art buildings, colorful terrain tiles, and a game-like visual vocabulary." },
      zh: { name: "等轴像素地图", description: "干净的等轴3D地图，像素建筑、彩色地形和游戏风格视觉元素。" },
      es: { name: "Mapa Isométrico", description: "Mapa 3D isométrico limpio con edificios pixel-art, mosaicos de terreno coloridos y un vocabulario visual estilo videojuego." },
      fr: { name: "Carte Isométrique", description: "Carte 3D isométrique épurée avec bâtiments en pixel art, tuiles de terrain colorées et un vocabulaire visuel inspiré des jeux vidéo." },
      de: { name: "Isometrische Karte", description: "Klare isometrische 3D-Karte mit Pixel-Art-Gebäuden, bunten Geländekacheln und einem spieleartigen visuellen Vokabular." },
      ja: { name: "アイソメトリックマップ", description: "ピクセルアートの建物、カラフルな地形タイル、ゲームのような視覚言語を備えたクリーンなアイソメトリック3Dマップ。" },
      ko: { name: "아이소메트릭 지도", description: "픽셀 아트 건물, 다채로운 지형 타일, 게임 같은 시각 언어가 있는 깔끔한 아이소메트릭 3D 지도." },
      pt: { name: "Mapa Isométrico", description: "Mapa 3D isométrico limpo com edifícios em pixel art, tiles de terreno coloridos e vocabulário visual estilo videogame." },
      it: { name: "Mappa Isometrica", description: "Mappa 3D isometrica pulita con edifici in pixel art, tessere di terreno colorate e un vocabolario visivo da videogioco." },
      ar: { name: "خريطة متساوية القياس", description: "خريطة ثلاثية الأبعاد متساوية القياس بمبانٍ بأسلوب البكسل وبلاطات تضاريس ملونة ولغة بصرية تشبه الألعاب." },
    },
  },
  {
    id: "holographic-future",
    previewEmoji: "🛸",
    promptSuffix:
      "Style: futuristic holographic travel map with a sleek sci-fi interface. Composition: top-down or slightly tilted map with layered transparent UI panels floating above the surface. Color system: assign a distinct glowing neon color to each day (e.g. Day 1 cyan, Day 2 magenta, Day 3 electric blue, Day 4 lime, Day 5 violet) and include a small digital legend panel. Geography: preserve relative direction and approximate spacing between stops so the map feels spatially coherent. Routes: glowing animated-style paths connecting stops, with light trails or pulse effects. Landmarks: simplified 3D holographic projections or wireframe models rising from the map. UI details: floating labels, subtle grids, coordinate markers, HUD elements, minimal icons. Lighting: soft glow, glass-like transparency, volumetric light effects. Background: dark or deep gradient surface to enhance contrast. Overall mood: high-tech, immersive, like a next-gen navigation system or AR interface. Constraints: clean layout, avoid clutter, ensure labels and routes remain readable.",
    translations: {
      en: { name: "Holographic Future", description: "Sleek sci-fi map with glowing neon routes, floating HUD panels, and wireframe holographic landmarks." },
      zh: { name: "全息未来", description: "时尚科幻地图，霓虹发光路线、悬浮HUD面板和线框全息地标。" },
      es: { name: "Futuro Holográfico", description: "Mapa elegante de ciencia ficción con rutas neón brillantes, paneles HUD flotantes y monumentos holográficos de wireframe." },
      fr: { name: "Futur Holographique", description: "Carte futuriste élégante avec des itinéraires néon lumineux, des panneaux HUD flottants et des monuments holographiques en filaire." },
      de: { name: "Holografische Zukunft", description: "Elegante Sci-Fi-Karte mit leuchtenden Neon-Routen, schwebenden HUD-Panels und holografischen Drahtgitter-Wahrzeichen." },
      ja: { name: "ホログラフィック未来", description: "ネオンに輝くルート、浮遊するHUDパネル、ワイヤーフレームのホログラフィック・ランドマークを備えた洗練されたSF地図。" },
      ko: { name: "홀로그램 미래", description: "빛나는 네온 경로, 떠다니는 HUD 패널, 와이어프레임 홀로그램 랜드마크가 있는 세련된 SF 지도." },
      pt: { name: "Futuro Holográfico", description: "Mapa de ficção científica elegante com rotas neon brilhantes, painéis HUD flutuantes e marcos holográficos em wireframe." },
      it: { name: "Futuro Olografico", description: "Mappa fantascientifica elegante con percorsi al neon brillanti, pannelli HUD fluttuanti e monumenti olografici in wireframe." },
      ar: { name: "المستقبل الهولوغرامي", description: "خريطة خيال علمي أنيقة مع مسارات نيون متوهجة ولوحات HUD عائمة ومعالم هولوغرامية بأسلوب الإطار السلكي." },
    },
  },
  {
    id: "natgeo-explorer",
    previewEmoji: "🧭",
    promptSuffix:
      "Style: realistic expedition-style travel map inspired by documentary cartography. Composition: top-down illustrated terrain map with natural geographic features (mountains, rivers, coastlines). Color palette: earthy tones — sand, olive, deep green, muted blue, warm brown. Geography: preserve relative direction and approximate distances between stops for a believable map layout. Routes: subtle expedition paths (dashed or hand-drawn lines) connecting stops in order. Landmarks: semi-realistic illustrated elements integrated into the terrain. Details: small annotation notes, coordinate-style labels, elevation hints, compass rose, scale bar. Texture: slightly rough paper or field notebook feel. Typography: clean, understated, documentary-style labeling. Overall mood: adventurous, educational, like a professional explorer's field map. Constraints: avoid stylization overload, keep information clear and grounded.",
    translations: {
      en: { name: "Explorer Field Map", description: "Documentary expedition map with earthy tones, terrain features, dashed routes, and explorer-style annotations." },
      zh: { name: "探险家地图", description: "纪录片式探险地图，大地色调、地形特征、虚线路线和探险家风格的标注。" },
      es: { name: "Mapa de Expedición", description: "Mapa documental de expedición con tonos terrosos, características del terreno, rutas punteadas y anotaciones estilo explorador." },
      fr: { name: "Carte d'Explorateur", description: "Carte d'expédition documentaire avec tons terreux, reliefs, itinéraires en pointillés et annotations d'explorateur." },
      de: { name: "Forscher-Karte", description: "Dokumentarische Expeditionskarte mit erdigen Tönen, Geländemerkmalen, gestrichelten Routen und Forscher-Anmerkungen." },
      ja: { name: "探検家マップ", description: "アースカラー、地形の特徴、破線ルート、探検家風の注釈が描かれたドキュメンタリー風の遠征マップ。" },
      ko: { name: "탐험가 지도", description: "어스 톤, 지형 특징, 점선 경로, 탐험가 스타일 주석이 있는 다큐멘터리 원정 지도." },
      pt: { name: "Mapa de Explorador", description: "Mapa de expedição documental com tons terrosos, relevo, rotas tracejadas e anotações estilo explorador." },
      it: { name: "Mappa dell'Esploratore", description: "Mappa di spedizione documentaria con tonalità terrose, rilievi del terreno, percorsi tratteggiati e annotazioni da esploratore." },
      ar: { name: "خريطة المستكشف", description: "خريطة استكشافية وثائقية بألوان ترابية ومعالم تضاريسية ومسارات متقطعة وتعليقات بأسلوب المستكشفين." },
    },
  },
  {
    id: "watercolor-sketch",
    previewEmoji: "🎭",
    promptSuffix:
      "Style: watercolor and ink travel journal illustration. Composition: open sketchbook-style layout, slightly asymmetrical, with breathing space. Rendering: loose ink linework with soft watercolor washes that bleed naturally into paper texture. Routes: thin hand-drawn ink line connecting stops, with subtle color accents. Landmarks: quick expressive sketches, not overly detailed. Details: handwritten-style annotations, small arrows, minimal legend. Texture: visible paper grain, soft pigment pooling and edge bleeding. Overall mood: personal, spontaneous, an artistic travel diary. Constraints: light and airy composition; avoid heavy saturation or over-detailing.",
    translations: {
      en: { name: "Watercolor Sketch", description: "Soft, dreamy watercolor and ink sketch style — loose brushwork, gentle washes, and hand-drawn charm." },
      zh: { name: "水彩速写", description: "柔和梦幻的水彩素描风格——随意的笔触、轻柔的渐变和手绘魅力。" },
      es: { name: "Boceto Acuarela", description: "Estilo de boceto suave y soñador con acuarela y tinta — pinceladas sueltas, lavados suaves y encanto dibujado a mano." },
      fr: { name: "Croquis Aquarelle", description: "Style croquis aquarelle et encre doux et rêveur — coups de pinceau lâches, lavis doux et charme dessiné à la main." },
      de: { name: "Aquarell-Skizze", description: "Weicher, träumerischer Aquarell- und Tuschezeichnungsstil — lockerer Pinselstrich, sanfte Lavierungen und handgezeichneter Charme." },
      ja: { name: "水彩スケッチ", description: "柔らかく夢のような水彩とインクのスケッチスタイル——自由な筆使い、優しいウォッシュ、手描きの魅力。" },
      ko: { name: "수채화 스케치", description: "부드럽고 꿈결 같은 수채화와 잉크 스케치 스타일 — 자유로운 붓놀림, 부드러운 그라데이션, 손그림의 매력." },
      pt: { name: "Esboço em Aquarela", description: "Estilo suave e sonhador de esboço em aquarela e tinta — pinceladas soltas, lavagens suaves e charme desenhado à mão." },
      it: { name: "Schizzo ad Acquerello", description: "Stile di schizzo ad acquerello e inchiostro morbido e onirico — pennellate libere, sfumature delicate e fascino disegnato a mano." },
      ar: { name: "رسم مائي", description: "أسلوب رسم مائي وحبر ناعم وحالم — ضربات فرشاة حرة وألوان لطيفة وسحر الرسم اليدوي." },
    },
  },
  {
    id: "anime-realism",
    previewEmoji: "🎨",
    promptSuffix:
      "Style: anime-realism hybrid travel map combining cel-shaded anime characters and landmarks with detailed semi-photorealistic environments. Composition: top-down illustrated map with slight perspective, clean and readable layout. Color system: assign a distinct color to each day (e.g. Day 1 warm orange, Day 2 teal, Day 3 magenta, Day 4 lime, Day 5 violet) and include a small color-coded legend in a corner. Geography: preserve relative direction and approximate distances between stops so the layout feels geographically coherent. Routes: hand-drawn paths in each day's color connecting stops in sequence. Details: chibi-style icons at each stop, small speech bubbles with short tips in the local language, decorative compass rose. Background: soft watercolor wash texture. Overall mood: whimsical, cinematic, like a hand-painted Studio Ghibli travel poster. Constraints: balanced composition, avoid clutter, keep routes and labels legible.",
    translations: {
      en: { name: "Anime + Realism", description: "A stunning blend of anime illustration and photorealistic scenes — iconic Japanese animation style meets real-world landscapes." },
      zh: { name: "动漫写实融合", description: "动漫风格与写实风景的完美融合，标志性的日本动画风格与真实世界景色交汇。" },
      es: { name: "Anime + Realismo", description: "Una impresionante mezcla de ilustración anime y escenas fotorrealistas — el icónico estilo de animación japonesa se encuentra con paisajes del mundo real." },
      fr: { name: "Animé + Réalisme", description: "Un superbe mélange d'illustration animée et de scènes photoréalistes — le style emblématique de l'animation japonaise rencontre les paysages réels." },
      de: { name: "Anime + Realismus", description: "Eine atemberaubende Mischung aus Anime-Illustration und fotorealistischen Szenen — ikonischer japanischer Animationsstil trifft auf reale Landschaften." },
      ja: { name: "アニメ + リアリズム", description: "アニメイラストと写実的なシーンの見事な融合——日本の象徴的なアニメスタイルと現実の風景が出会う。" },
      ko: { name: "애니메 + 사실주의", description: "애니메이션 일러스트와 사실적인 장면의 멋진 조화 — 상징적인 일본 애니메이션 스타일과 실제 풍경이 만난다." },
      pt: { name: "Anime + Realismo", description: "Uma mistura impressionante de ilustração anime e cenas fotorrealistas — o icônico estilo de animação japonesa encontra paisagens do mundo real." },
      it: { name: "Anime + Realismo", description: "Una straordinaria fusione di illustrazione anime e scene fotorealistiche — l'iconico stile di animazione giapponese incontra paesaggi reali." },
      ar: { name: "أنمي + واقعية", description: "مزيج مذهل من رسوم الأنمي والمشاهد الواقعية — يلتقي أسلوب الرسوم المتحركة اليابانية الأيقوني بالمناظر الطبيعية الحقيقية." },
    },
  },
  {
    id: "vintage-postcard",
    previewEmoji: "📮",
    promptSuffix:
      "Style: mid-century vintage travel postcard (1950s) with a screen-printed illustration look. Color palette: muted sepia, terracotta, faded teal, and warm cream tones. Composition: poster-style layout with a clear focal landmark and surrounding illustrated map elements. Texture: aged paper grain, subtle stains, slight color fading. Routes: dotted travel lines connecting stops, minimal but clear. Details: hand-lettered destination names, postage stamp border, retro compass, small illustrated landmark vignettes. Rendering: cross-hatching and flat color blocks, slightly imperfect ink edges. Overall mood: nostalgic, romanticized travel advertising. Constraints: keep text readable, avoid overcrowding, maintain vintage print authenticity.",
    translations: {
      en: { name: "Vintage Postcard", description: "Retro illustrated travel postcard with muted earthy tones, hand-lettered typography, and mid-century map aesthetics." },
      zh: { name: "复古明信片", description: "复古插画风格明信片，哑光大地色调、手写字体和中世纪地图美学。" },
      es: { name: "Postal Vintage", description: "Postal de viaje ilustrada retro con tonos terrosos apagados, tipografía a mano y estética de mapa de mediados de siglo." },
      fr: { name: "Carte Postale Vintage", description: "Carte postale de voyage illustrée rétro aux tons terreux atténués, typographie à la main et esthétique cartographique du milieu du siècle." },
      de: { name: "Vintage-Postkarte", description: "Retro illustrierte Reisepostkarte mit gedämpften erdigen Tönen, handgeschriebener Typografie und Karten-Ästhetik der Jahrhundertmitte." },
      ja: { name: "ヴィンテージポストカード", description: "落ち着いたアースカラー、手書きのタイポグラフィ、ミッドセンチュリーの地図美学を備えたレトロな旅行ポストカード。" },
      ko: { name: "빈티지 엽서", description: "차분한 어스 톤, 손글씨 타이포그래피, 미드센추리 지도 미학이 담긴 레트로 일러스트 여행 엽서." },
      pt: { name: "Cartão Postal Vintage", description: "Cartão postal de viagem ilustrado retrô com tons terrosos suaves, tipografia à mão e estética de mapa do meio do século." },
      it: { name: "Cartolina Vintage", description: "Cartolina di viaggio illustrata retrò con tonalità terrose tenui, tipografia disegnata a mano ed estetica cartografica di metà secolo." },
      ar: { name: "بطاقة بريدية كلاسيكية", description: "بطاقة بريدية للسفر برسوم كلاسيكية بألوان ترابية هادئة وخطوط مكتوبة يدوياً وجماليات خرائط منتصف القرن." },
    },
  },
  {
    id: "ink-chinese",
    previewEmoji: "🖌️",
    promptSuffix:
      "Style: traditional Chinese ink wash painting (水墨画), inspired by Song Dynasty landscapes. Composition: flowing scroll-like layout with layered depth and generous negative space. Rendering: expressive brushwork, gradients from deep black to light gray, misty atmospheric perspective. Landmarks: interpreted as classical mountains, pavilions, rivers, and natural forms. Routes: a continuous red thread (红线) weaving through the landscape. Details: elegant calligraphy annotations, red seal stamps (印章). Texture: rice paper effect, ink diffusion and brush variation. Overall mood: serene, poetic, timeless. Constraints: minimalistic composition, emphasize empty space, avoid modern visual clutter.",
    translations: {
      en: { name: "Chinese Ink Wash", description: "Traditional Chinese ink painting style — bold brushstrokes, misty mountains, and classical landscape composition." },
      zh: { name: "中国水墨", description: "传统中国水墨画风格——浓烈笔触、云雾山峦和古典山水构图。" },
      es: { name: "Tinta China", description: "Estilo tradicional de pintura china con tinta — pinceladas audaces, montañas brumosas y composición clásica del paisaje." },
      fr: { name: "Lavis d'Encre Chinois", description: "Style traditionnel de peinture chinoise à l'encre — coups de pinceau audacieux, montagnes brumeuses et composition paysagère classique." },
      de: { name: "Chinesische Tuschmalerei", description: "Traditioneller chinesischer Tuschmalereistil — kräftige Pinselstriche, nebelverhangene Berge und klassische Landschaftskomposition." },
      ja: { name: "中国水墨画", description: "伝統的な中国水墨画スタイル——力強い筆使い、霞む山々、古典的な山水構図。" },
      ko: { name: "중국 수묵화", description: "전통 중국 수묵화 스타일 — 대담한 붓놀림, 안개 낀 산, 고전적인 산수 구도." },
      pt: { name: "Tinta Chinesa", description: "Estilo tradicional de pintura chinesa com tinta — pinceladas ousadas, montanhas enevoadas e composição paisagística clássica." },
      it: { name: "Inchiostro Cinese", description: "Stile tradizionale della pittura cinese a inchiostro — pennellate decise, montagne nebbiose e composizione paesaggistica classica." },
      ar: { name: "الحبر الصيني", description: "أسلوب الرسم الصيني التقليدي بالحبر — ضربات فرشاة جريئة وجبال ضبابية وتكوين منظر طبيعي كلاسيكي." },
    },
  },
  {
    id: "cinematic-poster",
    previewEmoji: "🎬",
    promptSuffix:
      "Style: cinematic travel map designed like a movie poster. Composition: dramatic, poster-style layout with strong focal points and depth; slightly angled or perspective view rather than strict top-down. Color palette: high-contrast cinematic grading (teal/orange, warm highlights, deep shadows). Geography: loosely preserve relative positioning of stops while prioritizing visual storytelling. Routes: subtle glowing or light-trail paths guiding the viewer's eye through the journey. Landmarks: rendered as dramatic, larger-than-life scenes with lighting and atmosphere (sunset glow, mist, city lights). Typography: bold title-style destination text, cinematic placement. Details: atmospheric effects (fog, light rays, depth of field), dynamic composition. Background: rich environmental context (sky, horizon, terrain blending). Overall mood: epic, emotional, like a film about the journey. Constraints: maintain readability of key stops and routes, avoid excessive clutter, ensure poster-quality composition.",
    translations: {
      en: { name: "Cinematic Poster", description: "Dramatic movie-poster map with teal-and-orange grading, glowing routes, and larger-than-life landmark scenes." },
      zh: { name: "电影海报", description: "戏剧化的电影海报地图，青橙色调、发光路线和史诗般的地标场景。" },
      es: { name: "Póster Cinematográfico", description: "Mapa estilo cartel de cine con gradación teal-naranja, rutas brillantes y escenas de monumentos épicas." },
      fr: { name: "Affiche Cinématique", description: "Carte style affiche de cinéma avec étalonnage teal-orange, itinéraires lumineux et scènes de monuments épiques." },
      de: { name: "Kino-Poster", description: "Dramatische Kinoplakat-Karte mit Teal-Orange-Grading, leuchtenden Routen und überlebensgroßen Wahrzeichen-Szenen." },
      ja: { name: "シネマポスター", description: "ティール＆オレンジのカラーグレーディング、輝くルート、壮大なランドマークシーンを備えたドラマチックな映画ポスター風の地図。" },
      ko: { name: "시네마틱 포스터", description: "틸-오렌지 그레이딩, 빛나는 경로, 웅장한 랜드마크 장면이 있는 영화 포스터 스타일 지도." },
      pt: { name: "Pôster Cinematográfico", description: "Mapa estilo pôster de cinema com gradação teal-laranja, rotas brilhantes e cenas de marcos épicas." },
      it: { name: "Poster Cinematografico", description: "Mappa in stile poster cinematografico con grading teal-arancione, percorsi luminosi e scene di monumenti epiche." },
      ar: { name: "ملصق سينمائي", description: "خريطة درامية بأسلوب ملصق الأفلام مع تدرج تركوازي-برتقالي ومسارات متوهجة ومشاهد معالم ملحمية." },
    },
  },
];
