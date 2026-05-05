export type StyleTranslation = { name: string; description: string };

export type Style = {
  id: string;
  promptSuffix: string;
  previewEmoji: string;
  translations: Record<string, StyleTranslation>;
};

export const STYLES: Style[] = [
  {
    id: "anime-realism",
    previewEmoji: "🎨",
    promptSuffix:
      "Style: blend anime illustration with photorealistic scenery — cel-shaded characters and landmarks with vibrant anime colors, yet detailed realistic backgrounds. Use a DISTINCT color for each day's route and stops (e.g. Day 1 warm orange, Day 2 teal, Day 3 magenta, Day 4 lime, Day 5 violet, etc.) and include a small color-coded day legend in a corner. Each stop must be placed according to its real relative geographic position — preserve the true bearings and rough proportional distances between stops as described in the geographic context, so the layout reads like an accurate (if stylized) map rather than a random arrangement. Include hand-drawn route lines in each day's color connecting that day's stops in order, cute chibi-style icons at each stop, speech bubbles with tips in the local language, a decorative compass rose, and a soft watercolor wash on the map background. The overall feel should be like a Studio Ghibli travel poster.",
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
      "Style: vintage travel poster / retro postcard — aged paper texture, muted sepia and terracotta palette, hand-lettered destination names, mid-century illustration style with cross-hatch shading. Add postage stamp borders, a retro compass, dotted route lines, and illustrated vignettes of each landmark in the style of 1950s travel art.",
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
    id: "watercolor-sketch",
    previewEmoji: "🎭",
    promptSuffix:
      "Style: loose watercolor and ink travel sketch — soft color washes bleeding at the edges, visible ink linework, paper grain texture. The route is a hand-drawn ink line with small watercolor splashes at each stop. Each landmark is illustrated as a quick expressive sketch. Add handwritten-style annotations and a minimal watercolor legend. Overall feel: like an artist's personal travel journal.",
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
    id: "isometric-pixel",
    previewEmoji: "🗺️",
    promptSuffix:
      "Style: isometric 3D pixel-art travel map — clean geometric shapes, bright flat colors, visible grid, landmark buildings rendered as tiny 3D isometric blocks. The route is a glowing neon path. Each stop has a floating location pin with landmark name. Add a mini info card for each stop with emoji icons and key tips. Game-map aesthetic, playful and clear.",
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
    id: "ink-chinese",
    previewEmoji: "🖌️",
    promptSuffix:
      "Style: traditional Chinese ink wash painting (水墨画) — bold expressive brushstrokes, graduated ink washes from black to pale gray, misty atmospheric perspective. Mountains and landmarks rendered as classical Chinese landscape elements. The route is a flowing red thread (红线). Add elegant Chinese calligraphy-style annotations for each stop and seal stamps (印章). Overall feel: a contemporary travel map drawn in the style of a Song Dynasty landscape scroll.",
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
];
