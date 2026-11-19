export type StyleTranslation = { name: string; description: string };

export type Style = {
  id: string;
  promptSuffix: string;
  previewEmoji: string;
  previewImageUrl?: string;
  originalImageUrl?: string;
  origin?: "preset" | "curated" | "x" | "prompt";
  translations: Record<string, StyleTranslation>;
};

export const STYLES: Style[] = [
  {
    id: "kawaii-sticker",
    previewEmoji: "🧁",
    promptSuffix:
      "Style: playful kawaii sticker travel map. Composition: flat top-down map with a soft rounded layout and generous breathing space. Color system: pastel palette (peach, mint, lavender, baby blue, butter yellow); assign each day a soft distinct color and include a cute legend. Routes: rounded bubbly roads with candy-like dashed accents. Stops & landmarks: emoji-style pins, tiny illustrated food icons (sushi, croissant, ice cream, ramen, gelato) where relevant, smiling sticker landmarks. Decorative: doodle clouds, sparkles, hearts, stars, tiny characters scattered as accents. Labels: rounded handwritten bubble fonts. Background: lightly textured pastel surface. Mood: cheerful, cozy, planner-page shareable. Constraints: keep layout uncluttered; routes and stops must remain easy to follow.",
    translations: {
      en: { name: "Kawaii Stickers", description: "Playful pastel sticker map with emoji pins, doodle clouds, tiny food icons and rounded candy-like roads." },
      zh: { name: "可爱贴纸", description: "俏皮的粉彩贴纸地图，配有表情符号图钉、涂鸦云朵、迷你美食图标和圆润糖果般的道路。" },
      es: { name: "Pegatinas Kawaii", description: "Mapa estilo pegatina pastel con pines emoji, nubes garabateadas, mini iconos de comida y calles redondeadas tipo dulce." },
      fr: { name: "Stickers Kawaii", description: "Carte autocollant pastel ludique avec épingles emoji, nuages griffonnés, petites icônes gourmandes et routes arrondies comme des bonbons." },
      de: { name: "Kawaii-Sticker", description: "Verspielte Pastell-Sticker-Karte mit Emoji-Pins, Kritzelwolken, kleinen Food-Icons und runden Bonbon-Straßen." },
      ja: { name: "カワイイステッカー", description: "絵文字ピン、落書き雲、小さなフードアイコン、丸いキャンディのような道路を備えたパステル・ステッカー風マップ。" },
      ko: { name: "카와이 스티커", description: "이모지 핀, 낙서 구름, 작은 음식 아이콘, 둥근 사탕 같은 도로가 있는 파스텔 스티커 지도." },
      pt: { name: "Adesivos Kawaii", description: "Mapa estilo adesivo pastel com pinos emoji, nuvens rabiscadas, mini ícones de comida e ruas arredondadas como doces." },
      it: { name: "Adesivi Kawaii", description: "Mappa adesivo pastello giocosa con spille emoji, nuvolette scarabocchiate, mini icone di cibo e strade arrotondate come caramelle." },
      ar: { name: "ملصقات كاواي", description: "خريطة ملصقات باستيل مرحة مع دبابيس إيموجي وغيوم مرسومة باليد وأيقونات طعام صغيرة وطرق مستديرة كالحلوى." },
    },
  },
  {
    id: "isometric-pixel",
    previewEmoji: "🌾",
    promptSuffix:
      "Style: Stardew Valley-inspired 16-bit pixel-art travel map, top-down with very slight 3/4 perspective like a classic cozy farming RPG (Stardew Valley, Harvest Moon, Earthbound). Rendering: chunky crisp pixels, hand-placed dithering, limited warm cozy palette (sage greens, golden wheat, terracotta roofs, soft blue water, lavender shadows), clear pixel outlines on every object, NO anti-aliasing, NO photo realism, NO smooth gradients — everything must read as authentic retro game tiles. Composition: tile-based world map with each landmark drawn as a cute pixel building or scene (pixel temples, pixel ramen shops, pixel mountains, pixel beaches, pixel cafés) sitting on grass / dirt / cobblestone tiles. Routes: dotted pixel paths or pixel railway tracks connecting stops in order, with tiny pixel signposts at each stop showing the place name in a pixel font. Characters: scatter several adorable pixel-art chibi travelers (4–6 of them) walking the routes — a backpacker, a couple holding hands, someone with a camera, a kid chasing a pixel cat — each only ~16–24 pixels tall but clearly readable. Details: pixel trees, pixel flowers, tiny pixel animals (cats, chickens, fish), pixel benches, pixel lanterns, a pixel compass rose in a corner. Background: cozy game-map feel with tiled terrain and a soft pixel border frame. Mood: warm, cozy, nostalgic, wholesome SNES-era cottagecore. Constraints: image must look like an authentic Stardew-Valley-style pixel-art game screenshot, not a 3D render or smooth illustration; keep stops in roughly correct relative positions; labels legible in a pixel font.",
    translations: {
      en: { name: "Stardew Valley Pixel", description: "Cozy 16-bit pixel-art map in the style of Stardew Valley — pixel buildings, dotted paths and chibi pixel travelers on tiled terrain." },
      zh: { name: "星露谷像素风", description: "星露谷风格的16位像素艺术地图——像素建筑、点状小路和小小像素旅人，温暖怀旧的田园感。" },
      es: { name: "Píxel Stardew Valley", description: "Mapa píxel-art acogedor de 16 bits al estilo Stardew Valley — edificios píxel, senderos punteados y viajeros chibi sobre terreno en tiles." },
      fr: { name: "Pixel Stardew Valley", description: "Carte pixel-art 16 bits cosy façon Stardew Valley — bâtiments pixel, chemins pointillés et voyageurs chibi sur un terrain en tuiles." },
      de: { name: "Stardew-Valley-Pixel", description: "Gemütliche 16-Bit-Pixel-Art-Karte im Stil von Stardew Valley — Pixelgebäude, gepunktete Pfade und Chibi-Pixel-Reisende auf gekacheltem Terrain." },
      ja: { name: "スターデュバレー・ピクセル", description: "Stardew Valley風の16ビットドット絵マップ — ピクセル建物、点線の道、タイル地形の上を歩くちびピクセル旅人。" },
      ko: { name: "스타듀밸리 픽셀", description: "스타듀밸리 스타일의 아늑한 16비트 픽셀 아트 지도 — 픽셀 건물, 점선 길, 타일 지형 위의 치비 픽셀 여행자들." },
      pt: { name: "Pixel Stardew Valley", description: "Mapa pixel-art aconchegante de 16 bits estilo Stardew Valley — edifícios pixel, trilhas pontilhadas e viajantes chibi em terreno em tiles." },
      it: { name: "Pixel Stardew Valley", description: "Mappa pixel-art accogliente a 16 bit in stile Stardew Valley — edifici pixel, sentieri punteggiati e viaggiatori chibi su terreno a tile." },
      ar: { name: "بكسل ستارديو فالي", description: "خريطة بكسل آرت دافئة بأسلوب Stardew Valley بدقة 16-bit — مبانٍ بكسلية ومسارات منقّطة ومسافرون شيبي على تضاريس مبلّطة." },
    },
  },
  {
    id: "natgeo-explorer",
    previewEmoji: "🧭",
    promptSuffix:
      "Style: explorer's field-journal travel map that feels like a worn, lived-in notebook page. Composition: top-down terrain map with natural features (mountains, rivers, coastlines, forests) at the center, surrounded by journal-margin elements. Color palette: earthy — sand, olive, deep green, muted blue, warm brown — with occasional photographic accents. Texture: aged paper grain, faint coffee stains, slight smudges, taped-in passport stamps and ticket fragments. Routes: hand-drawn dashed paths in dark ink connecting stops in order. Landmarks: semi-realistic terrain illustrations plus small documentary-style photo vignettes pinned to the page at each stop. Details: ornate compass rose, scale bar, elevation hints, handwritten margin notes with arrows pointing to stops, pressed leaves. Typography: clean documentary labels mixed with handwritten annotations. Mood: adventurous, lived-in, like a real explorer's logbook. Constraints: keep information grounded and legible, avoid over-stylization.",
    translations: {
      en: { name: "Explorer Field Journal", description: "Worn notebook map with hand-drawn paths, coffee stains, passport stamps, handwritten notes and rich terrain textures." },
      zh: { name: "探险家手账", description: "斑驳笔记本风格地图，手绘路径、咖啡渍、护照盖章、手写笔记和丰富的地形纹理。" },
      es: { name: "Diario de Explorador", description: "Mapa estilo cuaderno gastado con rutas dibujadas a mano, manchas de café, sellos de pasaporte, notas manuscritas y texturas de terreno." },
      fr: { name: "Carnet d'Explorateur", description: "Carte façon carnet usé avec itinéraires dessinés à la main, taches de café, tampons de passeport, notes manuscrites et textures de terrain." },
      de: { name: "Forscher-Tagebuch", description: "Abgenutzte Notizbuch-Karte mit handgezeichneten Pfaden, Kaffeeflecken, Passstempeln, handgeschriebenen Notizen und Geländetexturen." },
      ja: { name: "探検家のフィールドノート", description: "手描きの道、コーヒー染み、パスポートスタンプ、手書きメモ、地形のテクスチャを備えた使い込まれたノート風マップ。" },
      ko: { name: "탐험가 필드 저널", description: "손으로 그린 경로, 커피 얼룩, 여권 스탬프, 손글씨 메모, 지형 텍스처가 있는 낡은 노트 스타일 지도." },
      pt: { name: "Diário de Explorador", description: "Mapa estilo caderno gasto com rotas desenhadas à mão, manchas de café, carimbos de passaporte, anotações manuscritas e texturas de terreno." },
      it: { name: "Diario dell'Esploratore", description: "Mappa stile taccuino vissuto con percorsi disegnati a mano, macchie di caffè, timbri di passaporto, note scritte a mano e texture del terreno." },
      ar: { name: "يوميات المستكشف الميدانية", description: "خريطة بأسلوب دفتر بالٍ مع مسارات مرسومة يدويًا وبقع قهوة وأختام جوازات وملاحظات مكتوبة بخط اليد وقوام تضاريسي." },
    },
  },
  {
    id: "holographic-future",
    previewEmoji: "🛸",
    promptSuffix:
      "Style: holographic cyber travel map resembling a futuristic GPS / AR navigation interface. Composition: top-down (or slightly tilted) city or regional map with translucent UI panels and AR overlays layered above the surface. Color system: dark base with glowing neon accents; assign each day a distinct neon color (cyan, magenta, electric blue, lime, violet) and show a small digital legend panel. Geography: preserve relative direction and approximate spacing so the map reads as a real navigable area. Routes: neon transit lines with light trails and pulse effects connecting stops in order. Landmarks: wireframe / holographic 3D projections rising from the map surface for each stop. UI details: floating AR labels, coordinate markers, HUD elements, subtle scan grids, minimal glyph icons, mini info-cards. Lighting: soft volumetric glow, glass-like transparency. Background: deep gradient or dark city silhouette to enhance contrast. Mood: high-tech, immersive, AR navigation. Constraints: maintain readability of routes and labels, avoid clutter.",
    translations: {
      en: { name: "Holographic Cyber Map", description: "Futuristic GPS / AR interface map with neon transit lines, floating holographic labels and glowing HUD overlays." },
      zh: { name: "全息赛博地图", description: "未来感GPS/AR界面地图，霓虹交通线、悬浮全息标签和发光HUD覆盖层。" },
      es: { name: "Mapa Cibernético Holográfico", description: "Mapa de interfaz GPS/AR futurista con líneas de tránsito neón, etiquetas holográficas flotantes y superposiciones HUD brillantes." },
      fr: { name: "Carte Cyber Holographique", description: "Carte d'interface GPS/AR futuriste avec lignes de transit néon, étiquettes holographiques flottantes et superpositions HUD lumineuses." },
      de: { name: "Holografische Cyber-Karte", description: "Futuristische GPS/AR-Schnittstellen-Karte mit Neon-Transitlinien, schwebenden holografischen Labels und leuchtenden HUD-Overlays." },
      ja: { name: "ホログラフィック・サイバーマップ", description: "ネオンの交通ライン、浮遊するホログラム・ラベル、輝くHUDオーバーレイを備えた未来的なGPS/ARインターフェース・マップ。" },
      ko: { name: "홀로그램 사이버 지도", description: "네온 노선, 떠다니는 홀로그램 라벨, 빛나는 HUD 오버레이가 있는 미래형 GPS/AR 인터페이스 지도." },
      pt: { name: "Mapa Cibernético Holográfico", description: "Mapa de interface GPS/AR futurista com linhas de trânsito neon, etiquetas holográficas flutuantes e sobreposições HUD brilhantes." },
      it: { name: "Mappa Cyber Olografica", description: "Mappa di interfaccia GPS/AR futuristica con linee di transito al neon, etichette olografiche fluttuanti e sovrapposizioni HUD luminose." },
      ar: { name: "خريطة سيبر هولوغرامية", description: "خريطة بواجهة GPS/AR مستقبلية بخطوط نقل نيون وعلامات هولوغرامية عائمة وطبقات HUD متوهجة." },
    },
  },
  {
    id: "watercolor-sketch",
    previewEmoji: "🎨",
    promptSuffix:
      "Style: watercolor and ink travel-diary map that feels like an open sketchbook spread. Composition: slightly asymmetrical top-down map with generous negative space. Rendering: loose ink linework layered over soft watercolor washes that bleed naturally into a clearly visible paper texture. Routes: soft brushstroke paths connecting stops, with subtle color accents tracing the journey. Landmarks: quick expressive ink sketches (not over-detailed) placed at each stop. Details: handwritten ink labels, small arrows, minimal legend, occasional pigment splatters and edge bleed. Texture: imperfect paper grain, soft pooling, visible brush variation. Mood: personal, spontaneous, artistic travel diary. Constraints: keep the composition airy; avoid heavy saturation or over-detailing.",
    translations: {
      en: { name: "Watercolor Travel Diary", description: "Soft watercolor and ink sketchbook map with brush-stroke routes, ink labels and imperfect paper texture." },
      zh: { name: "水彩旅行日记", description: "柔和水彩与墨水速写本地图，笔触路线、墨水标签和不完美的纸张纹理。" },
      es: { name: "Diario de Viaje en Acuarela", description: "Mapa cuaderno de acuarela y tinta con rutas a pinceladas, etiquetas en tinta y textura de papel imperfecta." },
      fr: { name: "Carnet de Voyage Aquarelle", description: "Carte façon carnet aquarelle et encre avec itinéraires au pinceau, étiquettes à l'encre et texture de papier imparfaite." },
      de: { name: "Aquarell-Reisetagebuch", description: "Sanfte Aquarell- und Tusche-Skizzenbuch-Karte mit Pinselstrich-Routen, Tinten-Labels und unvollkommener Papiertextur." },
      ja: { name: "水彩トラベルダイアリー", description: "筆ストロークのルート、インクのラベル、不完全な紙のテクスチャを備えた柔らかな水彩とインクのスケッチブック・マップ。" },
      ko: { name: "수채화 여행 일기", description: "붓터치 경로, 잉크 라벨, 불완전한 종이 질감이 있는 부드러운 수채화·잉크 스케치북 지도." },
      pt: { name: "Diário de Viagem em Aquarela", description: "Mapa de caderno de aquarela e tinta com rotas em pincelada, etiquetas em tinta e textura de papel imperfeita." },
      it: { name: "Diario di Viaggio ad Acquerello", description: "Mappa stile sketchbook ad acquerello e inchiostro con percorsi a pennello, etichette a inchiostro e texture di carta imperfetta." },
      ar: { name: "يوميات السفر بالألوان المائية", description: "خريطة دفتر رسم بألوان مائية وحبر ناعمة مع مسارات بضربات فرشاة وعناوين بالحبر وقوام ورقي غير منتظم." },
    },
  },
  {
    id: "cinematic-poster",
    previewEmoji: "🎬",
    promptSuffix:
      "Style: painterly cinematic travel poster that feels like a hand-illustrated movie poster for an animated film about the journey. This is ARTISTIC and ILLUSTRATED — not photorealistic, no real-world textures, no photo composites. Think Studio Ghibli / Pixar / Mondo poster art rather than live-action photography. Composition: sweeping, painterly stylized aerial map view of the region, with a few hero landmarks rising gracefully from the landscape as elegant illustrated silhouettes or stylized icons (not realistic buildings). Landmarks: each iconic place reimagined as a beautiful artistic vignette — graceful, simplified, almost iconic — with painterly brushwork, soft edges, and an idealized sense of place. Avoid realism, photographic detail, or gritty texture; lean into clean illustrated forms and elegant negative space. Color palette: lush, harmonious cinematic palettes — warm golden hour, dusky violet twilight, deep indigo night, gentle teal-orange — applied as broad painterly washes, not film color-grading filters. Routes: a single elegant flowing route line (gold, glowing white, or a soft accent color) threaded gracefully through the landscape, integrated into the composition. Lighting: stylized cinematic light — soft glows, gentle god-rays, painted lens flares — kept artistic and decorative, never photographic. Typography: bold poster-art title typography, confident and elegant placement. Details: hand-painted clouds, birds, soft atmospheric washes; no photo-real texture, no film grain, no grit. Mood: emotional, romantic, like the key-art poster for an animated travel film. Constraints: stays a map-based illustration with stops in roughly correct positions and a visible route; landmarks beautiful and artistic; absolutely no photoreal rendering.",
    translations: {
      en: { name: "Cinematic Movie Poster", description: "Sweeping film-poster map with dramatic lighting, hero-shot landmarks and a route woven subtly into the emotional journey." },
      zh: { name: "电影海报", description: "宏大的电影海报地图，戏剧化灯光、英雄镜头般的地标，路线含蓄地融入情感旅程。" },
      es: { name: "Póster de Cine", description: "Mapa estilo cartel de cine envolvente con iluminación dramática, monumentos en plano hero y una ruta tejida sutilmente en el viaje emocional." },
      fr: { name: "Affiche de Cinéma", description: "Carte façon affiche de film immersive avec éclairage dramatique, monuments en plan héroïque et itinéraire subtilement intégré au voyage émotionnel." },
      de: { name: "Kino-Plakat", description: "Weitläufige Filmplakat-Karte mit dramatischer Beleuchtung, Hero-Shot-Wahrzeichen und einer subtil in die emotionale Reise eingewobenen Route." },
      ja: { name: "シネマ・ムービーポスター", description: "ドラマチックな照明、ヒーローショットのランドマーク、感情的な旅に控えめに織り込まれたルートを備えた壮大な映画ポスター風マップ。" },
      ko: { name: "시네마 무비 포스터", description: "드라마틱한 조명, 영웅 샷 랜드마크, 감정적 여정에 은은히 녹아든 경로가 있는 광활한 영화 포스터 지도." },
      pt: { name: "Pôster de Cinema", description: "Mapa estilo pôster de filme grandioso com iluminação dramática, marcos em plano herói e rota sutilmente tecida na jornada emocional." },
      it: { name: "Poster Cinematografico", description: "Mappa stile poster cinematografico ampio con illuminazione drammatica, monumenti in hero shot e percorso sottilmente intrecciato al viaggio emotivo." },
      ar: { name: "ملصق سينمائي", description: "خريطة بأسلوب ملصق فيلم واسع مع إضاءة درامية ومعالم بطولية ومسار منسوج بهدوء في رحلة عاطفية." },
    },
  },
  {
    id: "anime-realism",
    previewEmoji: "🌅",
    promptSuffix:
      "Style: anime-realism hybrid travel map combining cel-shaded anime characters with detailed semi-photorealistic environments. Composition: top-down illustrated map with slight perspective, clean and readable layout. MUST INCLUDE CHARACTERS: scatter multiple cute chibi anime characters (small travelers, couples, families, solo backpackers) actively doing things at and between the stops — walking with luggage, eating street food, taking photos, waving, riding bikes, pointing at landmarks, holding maps. Characters should appear at almost every stop and along the routes, clearly visible (not tiny dots). Color system: assign a distinct color to each day (e.g. Day 1 warm orange, Day 2 teal, Day 3 magenta, Day 4 lime, Day 5 violet) and include a small color-coded legend in a corner. Geography: preserve relative direction and approximate distances between stops so the layout feels geographically coherent. Routes: hand-drawn paths in each day's color connecting stops in sequence. Details: chibi anime figures at every stop, small speech bubbles with short tips in the local language, decorative compass rose. Background: soft watercolor wash texture. Overall mood: whimsical, cinematic, lively, like a hand-painted Studio Ghibli travel poster populated with anime travelers. Constraints: balanced composition, avoid clutter, keep routes and labels legible, characters must be present and easy to spot.",
    translations: {
      en: { name: "Makoto Shinkai Journey", description: "Lush Shinkai-style map with glowing skies, sunset clouds, train crossings and quiet cinematic city light." },
      zh: { name: "新海诚之旅", description: "丰富的新海诚风格地图，发光天空、夕阳云朵、铁路道口和宁静电影般的城市灯光。" },
      es: { name: "Viaje Estilo Makoto Shinkai", description: "Mapa exuberante estilo Shinkai con cielos luminosos, nubes de atardecer, cruces de trenes y luz urbana cinematográfica y tranquila." },
      fr: { name: "Voyage Façon Makoto Shinkai", description: "Carte luxuriante façon Shinkai avec ciels lumineux, nuages de coucher de soleil, passages à niveau et lumière urbaine cinématographique et paisible." },
      de: { name: "Makoto-Shinkai-Reise", description: "Üppige Shinkai-artige Karte mit leuchtenden Himmeln, Sonnenuntergangswolken, Bahnübergängen und ruhigem kinematografischen Stadtlicht." },
      ja: { name: "新海誠ジャーニー", description: "輝く空、夕焼け雲、踏切、静かでシネマティックな街明かりを描いた瑞々しい新海誠風のマップ。" },
      ko: { name: "마코토 신카이 여정", description: "빛나는 하늘, 노을 구름, 철도 건널목, 조용하고 시네마틱한 도시 불빛이 어우러진 풍성한 신카이 스타일 지도." },
      pt: { name: "Jornada Estilo Makoto Shinkai", description: "Mapa exuberante estilo Shinkai com céus luminosos, nuvens de pôr do sol, cruzamentos de trens e luz urbana cinematográfica e tranquila." },
      it: { name: "Viaggio Stile Makoto Shinkai", description: "Mappa lussureggiante stile Shinkai con cieli luminosi, nuvole al tramonto, passaggi a livello e luce urbana cinematografica e silenziosa." },
      ar: { name: "رحلة بأسلوب ماكوتو شينكاي", description: "خريطة غنية بأسلوب شينكاي مع سماء متوهجة وغيوم الغروب ومعابر سكك حديدية وإضاءة مدينة سينمائية هادئة." },
    },
  },
  {
    id: "vintage-postcard",
    previewEmoji: "📮",
    promptSuffix:
      "Style: mid-century vintage travel-poster map inspired by classic Japan National Railways (JNR) ads, Swiss tourism posters (think Herbert Matter), and 1950s American travel art. Composition: flat scenic top-down (or gentle aerial perspective) map with idealized, slightly stylized geography arranged as a confident poster. Color palette: bold flat color blocks — sun-faded reds, terracotta, ochre, muted teal, cream — limited palette with screen-printed quality. Typography: bold display typography for destination titles, retro travel-ad letterforms, hand-set feel, generous letter-spacing. Routes: clean dotted or solid lines connecting stops, minimal but elegant. Landmarks: idealized illustrated landmarks rendered as flat travel-poster vignettes (think 'Visit Hakone', 'Voyagez en Suisse', 'See America'). Texture: slight paper grain, subtle screen-print misregistration, light age fade. Details: poster-border framing, small compass rose, optional stamp accents. Mood: nostalgic, romanticized travel advertising, gallery-worthy. Constraints: limited color palette, bold confident shapes, avoid clutter — restrained and iconic.",
    translations: {
      en: { name: "Vintage Postcard", description: "Mid-century travel-poster map inspired by Japan rail ads and Swiss tourism art — bold typography, flat scenic composition, idealized landscapes." },
      zh: { name: "复古明信片", description: "中世纪旅行海报风格地图，灵感来自日本铁路广告与瑞士旅游艺术——粗体字体、扁平风景构图、理想化景观。" },
      es: { name: "Postal Vintage", description: "Mapa cartel de viaje de mediados de siglo inspirado en anuncios ferroviarios japoneses y arte turístico suizo — tipografía audaz, composición escénica plana, paisajes idealizados." },
      fr: { name: "Carte Postale Vintage", description: "Carte affiche de voyage mid-century inspirée des publicités ferroviaires japonaises et de l'art touristique suisse — typographie audacieuse, composition plate, paysages idéalisés." },
      de: { name: "Vintage-Postkarte", description: "Mid-Century-Reiseplakat-Karte, inspiriert von japanischen Bahnwerbungen und Schweizer Tourismuskunst — kräftige Typografie, flache szenische Komposition, idealisierte Landschaften." },
      ja: { name: "ヴィンテージポストカード", description: "日本国鉄広告とスイス観光ポスターに着想を得たミッドセンチュリーの旅行ポスター風マップ——力強いタイポグラフィ、フラットな風景構図、理想化された景観。" },
      ko: { name: "빈티지 엽서", description: "일본 철도 광고와 스위스 관광 포스터에서 영감을 받은 미드센추리 여행 포스터 지도 — 굵은 타이포그래피, 플랫한 풍경 구도, 이상화된 풍경." },
      pt: { name: "Cartão Postal Vintage", description: "Mapa pôster de viagem mid-century inspirado em anúncios ferroviários japoneses e arte turística suíça — tipografia ousada, composição plana, paisagens idealizadas." },
      it: { name: "Cartolina Vintage", description: "Mappa poster di viaggio mid-century ispirata a pubblicità ferroviarie giapponesi e arte turistica svizzera — tipografia decisa, composizione scenica piatta, paesaggi idealizzati." },
      ar: { name: "بطاقة بريدية كلاسيكية", description: "خريطة ملصق سفر منتصف القرن مستوحاة من إعلانات السكك الحديدية اليابانية وفن السياحة السويسري — خطوط جريئة وتكوين منظري مسطّح ومناظر مثالية." },
    },
  },
  {
    id: "metro-transit",
    previewEmoji: "🚇",
    promptSuffix:
      "Style: stylized metro / transit diagram inspired by the Tokyo subway map and the London Underground tube map. Composition: schematic flat map where geography is gently simplified to maximize readability — relative positions preserved, distances normalized. Lines: thick smooth colored route lines using transit-diagram conventions (45°/90° angles or gentle curves); assign each day a distinct line color (e.g. Day 1 red, Day 2 blue, Day 3 green, Day 4 orange, Day 5 purple). Stations: EVERY point of interest is drawn as a labeled station — circle or tick marker on the line — with the place name in clean sans-serif transit-map typography. Interchanges: where lines cross or share stops, draw white-bordered transfer markers (like Tokyo Metro's interchange icons). Background: clean off-white or pale gray. Details: small category symbols for stations (food, museum, viewpoint, shrine), a legend in a corner listing each day's line color, optional faint geographic hints (coastline silhouette, river outline) so it still reads as the real location. Typography: Helvetica / Frutiger / Johnston-style transit lettering. Mood: clean, informational, iconic transit-design aesthetic. Constraints: schematic clarity above realism, no clutter, every stop legible as a labeled station.",
    translations: {
      en: { name: "Metro Transit Diagram", description: "Schematic subway-map style with thick colored route lines and each stop drawn as a labeled station — Tokyo & London tube map inspired." },
      zh: { name: "地铁线路图", description: "示意性地铁图风格，粗实彩色线路，每个景点作为带标签的站点——灵感来自东京地铁与伦敦地铁。" },
      es: { name: "Diagrama de Metro", description: "Estilo de mapa de metro esquemático con líneas gruesas de colores y cada parada como estación etiquetada — inspirado en el metro de Tokio y Londres." },
      fr: { name: "Plan de Métro", description: "Style schématique de plan de métro avec lignes colorées épaisses et chaque arrêt en tant que station étiquetée — inspiré du métro de Tokyo et de Londres." },
      de: { name: "Metro-Plan", description: "Schematischer U-Bahn-Plan-Stil mit dicken farbigen Linien und jeder Stopp als beschriftete Station — inspiriert von der Tokioter und Londoner U-Bahn." },
      ja: { name: "メトロ路線図", description: "東京メトロとロンドン地下鉄に着想を得た、太い色付き路線と各スポットがラベル付き駅となる模式的な路線図スタイル。" },
      ko: { name: "메트로 노선도", description: "도쿄와 런던 지하철 노선도에서 영감을 받은 도식적 지하철 지도 스타일 — 굵은 컬러 노선과 각 명소가 라벨이 붙은 역." },
      pt: { name: "Diagrama de Metrô", description: "Estilo de mapa de metrô esquemático com linhas coloridas grossas e cada parada como estação etiquetada — inspirado nos metrôs de Tóquio e Londres." },
      it: { name: "Diagramma della Metro", description: "Stile mappa metro schematica con linee colorate spesse e ogni fermata come stazione etichettata — ispirata alle metro di Tokyo e Londra." },
      ar: { name: "مخطط مترو الأنفاق", description: "أسلوب خريطة مترو تخطيطي بخطوط ملوّنة عريضة وكل توقف كمحطة مُسمّاة — مستوحى من مترو طوكيو ولندن." },
    },
  },
  {
    id: "fantasy-rpg",
    previewEmoji: "🗡️",
    promptSuffix:
      "Style: hand-illustrated fantasy RPG world map in the spirit of classic adventure games and tabletop campaign maps. Composition: top-down parchment map of the region rendered as stylized fantasy cartography. Texture: aged parchment with rough deckled edges, ink bleed, scroll-like borders. Color palette: warm parchment cream, sepia ink, muted forest green, mountain gray, river blue, with occasional rich accents (gold, deep red). Geography: real-world stops reimagined as fantasy locations — towns drawn as little walled settlements, mountains as illustrated peaks, forests as cluster trees, water as rippled wavy lines. Landmarks: each stop rendered as a fantasy town vignette (castle, inn, port, temple, watchtower) labeled in calligraphic fantasy script alongside the real place name. Routes: a winding 'quest path' in dashed ink connecting stops in order, with little footprint or banner markers along the way. Details: ornate compass rose, sea monsters or tiny dragons in the water, scale bar reading 'leagues', heraldic shields, scattered tiny monsters guarding regions. Mood: adventurous, storybook, epic quest. Constraints: real geography stays recognizable (coastlines, relative positions), parchment readability preserved.",
    translations: {
      en: { name: "Fantasy RPG World Map", description: "Parchment adventure map with illustrated mountains, tiny monsters, fantasy towns and a winding quest path." },
      zh: { name: "奇幻RPG世界地图", description: "羊皮纸冒险地图，绘制的山脉、小怪物、奇幻城镇和蜿蜒的任务路径。" },
      es: { name: "Mapa Fantasía RPG", description: "Mapa de aventura en pergamino con montañas ilustradas, pequeños monstruos, pueblos de fantasía y un sinuoso camino de misión." },
      fr: { name: "Carte Fantasy RPG", description: "Carte d'aventure sur parchemin avec montagnes illustrées, petits monstres, villages fantastiques et chemin de quête sinueux." },
      de: { name: "Fantasy-RPG-Karte", description: "Pergament-Abenteuerkarte mit illustrierten Bergen, kleinen Monstern, Fantasy-Städten und einem geschwungenen Quest-Pfad." },
      ja: { name: "ファンタジーRPGワールドマップ", description: "羊皮紙の冒険マップ。描かれた山々、小さなモンスター、ファンタジー街並み、曲がりくねったクエストの道。" },
      ko: { name: "판타지 RPG 월드맵", description: "양피지 모험 지도 — 일러스트 산맥, 작은 몬스터, 판타지 마을, 구불구불한 퀘스트 경로." },
      pt: { name: "Mapa Fantasia RPG", description: "Mapa de aventura em pergaminho com montanhas ilustradas, pequenos monstros, vilas de fantasia e caminho de missão sinuoso." },
      it: { name: "Mappa Fantasy RPG", description: "Mappa d'avventura su pergamena con montagne illustrate, piccoli mostri, villaggi fantasy e un tortuoso sentiero della missione." },
      ar: { name: "خريطة عالم RPG الخيالية", description: "خريطة مغامرة على رقّ مع جبال مرسومة ومخلوقات صغيرة وبلدات خيالية ومسار مهمة متعرّج." },
    },
  },
  {
    id: "polaroid-scrapbook",
    previewEmoji: "📸",
    promptSuffix:
      "Style: travel scrapbook page collaging a hand-drawn map with taped polaroid photos, ticket stubs and handwritten memories. Composition: top-down hand-drawn map of the region as the BASE LAYER, with scrapbook elements overlaid around and on top of it. Map base: simple hand-drawn lines, soft colored fills, dashed route connecting stops in order — clearly visible underneath the collage. Overlays at each stop: a taped polaroid-style photo vignette (with white border and slight drop shadow) showing that location, attached with washi tape, paper clips, or torn tape strips at slight angles. Memory props: ticket stubs, boarding passes, pressed leaves, postage stamps, small museum passes, handwritten dates and short captions on lined paper scraps. Texture: warm scrapbook paper background with subtle fibers; layered shadows giving real depth between elements. Typography: handwritten cursive notes and dates, marker scribbles. Mood: warm, nostalgic, sentimental, hand-crafted. Constraints: the underlying map and route must stay readable through the collage — overlays decorate, they do not obscure the journey.",
    translations: {
      en: { name: "Polaroid Scrapbook", description: "Hand-drawn map collaged with taped polaroid photos, ticket stubs, handwritten dates and layered travel memories." },
      zh: { name: "宝丽来剪贴簿", description: "手绘地图与胶带粘贴的宝丽来照片、票根、手写日期和层叠的旅行回忆拼贴而成。" },
      es: { name: "Álbum Polaroid", description: "Mapa dibujado a mano con fotos Polaroid pegadas, tickets, fechas manuscritas y recuerdos de viaje superpuestos." },
      fr: { name: "Carnet Polaroid", description: "Carte dessinée à la main collée avec photos Polaroid scotchées, billets, dates manuscrites et souvenirs de voyage superposés." },
      de: { name: "Polaroid-Scrapbook", description: "Handgezeichnete Karte, collagiert mit angeklebten Polaroid-Fotos, Tickets, handgeschriebenen Daten und geschichteten Reise-Erinnerungen." },
      ja: { name: "ポラロイド・スクラップブック", description: "テープで貼られたポラロイド写真、チケットの半券、手書きの日付、重なる旅の思い出が貼られた手描きマップのコラージュ。" },
      ko: { name: "폴라로이드 스크랩북", description: "테이프로 붙인 폴라로이드 사진, 티켓 조각, 손글씨 날짜, 겹겹의 여행 추억이 콜라주된 손그림 지도." },
      pt: { name: "Álbum Polaroid", description: "Mapa desenhado à mão colado com fotos Polaroid, canhotos de bilhetes, datas manuscritas e memórias de viagem em camadas." },
      it: { name: "Scrapbook Polaroid", description: "Mappa disegnata a mano con collage di foto Polaroid attaccate con nastro, biglietti, date scritte a mano e ricordi di viaggio stratificati." },
      ar: { name: "ألبوم بولارويد", description: "خريطة مرسومة يدويًا مع صور بولارويد ملصقة بشريط، وقصاصات تذاكر، وتواريخ مكتوبة بخط اليد، وذكريات سفر متراكمة." },
    },
  },
  {
    id: "minimal-navigation",
    previewEmoji: "📍",
    promptSuffix:
      "Style: ultra-minimal Apple Maps-inspired navigation map with elegant restraint and generous white space. Composition: top-down map with abundant negative space and a calm, uncluttered grid. Color palette: near-white background, soft pale-gray landmasses, gentle blue water, with one or two restrained accent colors for the route. Routes: a single elegant smooth curved route line with subtle gradient, gracefully connecting all stops in order — the hero element of the entire composition. Stops: tiny refined pin markers (a soft circle with a small dot inside, or a slim teardrop) at each stop, with minimal sans-serif labels in a light weight. Geographic features: only the most essential — coastlines, major rivers — rendered as gentle shapes with soft gradients, no fine detail. Typography: SF Pro / Inter-style modern sans, generous letter-spacing, sparse labels only where necessary. Details: a small unobtrusive compass or scale indicator, optional faint contour lines. Mood: serene, premium, calm, navigation-app polish. Constraints: maximum white space, minimum visual noise — refined and elegant above all else.",
    translations: {
      en: { name: "Minimal iOS", description: "Ultra-clean Apple-Maps-inspired map with abundant white space, elegant curved routes, soft gradients and sparse labels." },
      zh: { name: "极简 iOS", description: "极简的Apple地图风格地图，大量留白、优雅曲线路线、柔和渐变和稀疏标签。" },
      es: { name: "iOS Minimalista", description: "Mapa ultra limpio inspirado en Apple Maps con abundante espacio en blanco, elegantes rutas curvas, gradientes suaves y etiquetas mínimas." },
      fr: { name: "iOS Minimaliste", description: "Carte ultra épurée inspirée d'Apple Plans avec abondant espace blanc, élégantes courbes d'itinéraire, dégradés doux et étiquettes minimales." },
      de: { name: "Minimales iOS", description: "Ultra-saubere, von Apple Karten inspirierte Karte mit viel Weißraum, eleganten kurvigen Routen, sanften Verläufen und sparsamen Beschriftungen." },
      ja: { name: "ミニマル iOS", description: "Apple Mapsに着想を得た超クリーンなマップ。豊かな余白、優雅な曲線ルート、ソフトなグラデーション、ミニマルなラベル。" },
      ko: { name: "미니멀 iOS", description: "Apple Maps에서 영감을 받은 초깔끔한 지도 — 넉넉한 여백, 우아한 곡선 경로, 부드러운 그라데이션, 절제된 라벨." },
      pt: { name: "iOS Minimalista", description: "Mapa ultra limpo inspirado no Apple Maps com abundante espaço em branco, elegantes rotas curvas, gradientes suaves e etiquetas mínimas." },
      it: { name: "iOS Minimale", description: "Mappa ultra pulita ispirata ad Apple Mappe con ampio spazio bianco, eleganti curve di percorso, gradienti morbidi ed etichette minimali." },
      ar: { name: "iOS البسيط", description: "خريطة فائقة النظافة مستوحاة من Apple Maps مع مساحة بيضاء وفيرة وخطوط مسار منحنية أنيقة وتدرجات ناعمة وعناوين قليلة." },
    },
  },
];
