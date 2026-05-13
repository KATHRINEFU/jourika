import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Sparkles, ChevronLeft, RotateCcw, Wand2 } from "lucide-react";
import type { LanguageCode } from "@/lib/languages";

// -----------------------------------------------------------------------------
// 10 hidden travel dimensions. Each quiz answer contributes to one or more of
// these. Each archetype is described as a target vector across the same
// dimensions, and we score archetypes by dot product against the user's vector
// — so primary + secondary fall out naturally.
// -----------------------------------------------------------------------------
type Dimension =
  | "aesthetics"
  | "adventure"
  | "food"
  | "culture"
  | "luxury"
  | "spontaneity"
  | "pace"
  | "nightlife"
  | "healing"
  | "fantasy";

type DimVec = Partial<Record<Dimension, number>>;

type ArchetypeId =
  | "sunset_wanderer"
  | "urban_hunter"
  | "cozy_drifter"
  | "culture_collector"
  | "food_pilgrim"
  | "wild_explorer"
  | "fantasy_explorer"
  | "trend_chaser"
  | "zen_nomad"
  | "chaos_navigator";

type Archetype = {
  id: ArchetypeId;
  emoji: string;
  gradient: string;
  /** Target dimension vector — higher = more characteristic of this archetype. */
  vector: DimVec;
  en: { name: string; tagline: string; description: string; vibes: string[]; trips: string[] };
  zh: { name: string; tagline: string; description: string; vibes: string[]; trips: string[] };
  /** Per-archetype "what this means for the itinerary" — fed into the GPT draft prompt. */
  promptEN: string;
  promptZH: string;
};

const ARCHETYPES: Record<ArchetypeId, Archetype> = {
  sunset_wanderer: {
    id: "sunset_wanderer",
    emoji: "🌅",
    gradient: "from-orange-200 via-pink-200 to-amber-100",
    vector: { aesthetics: 3, healing: 2, fantasy: 1 },
    en: {
      name: "The Sunset Wanderer",
      tagline: "Slow days, golden hours, soft moments.",
      description:
        "You travel to feel things. Aesthetic cafes, rooftop sunsets, a notebook in your bag. You'd rather walk one neighborhood deeply than tick off ten landmarks.",
      vibes: ["Slow travel", "Golden hour", "Aesthetic cafes", "Emotional"],
      trips: ["Paris", "Kyoto", "Amalfi Coast"],
    },
    zh: {
      name: "日落漫游者",
      tagline: "慢节奏，金色时刻，柔软瞬间。",
      description:
        "你旅行是为了感受。氛围咖啡馆、屋顶夕阳、随身的小本子。比起打卡十个景点，你更愿意慢慢逛透一个街区。",
      vibes: ["慢旅行", "黄昏时刻", "氛围咖啡馆", "情绪向"],
      trips: ["巴黎", "京都", "阿马尔菲海岸"],
    },
    promptEN:
      "Plan a slow, emotional pace. Favor aesthetic cafes, golden-hour viewpoints, walkable neighborhoods, unhurried mornings. Max 3 stops/day. Mood over checklist.",
    promptZH:
      "请安排慢节奏、情绪向的行程。偏爱氛围咖啡馆、黄昏观景点、可步行街区、悠闲早晨。每天最多3个停留点。氛围优先于清单。",
  },
  urban_hunter: {
    id: "urban_hunter",
    emoji: "🌃",
    gradient: "from-fuchsia-300 via-purple-300 to-indigo-300",
    vector: { pace: 3, nightlife: 3, adventure: 1, food: 1 },
    en: {
      name: "The Urban Hunter",
      tagline: "Pack the day. Find what's next.",
      description:
        "You move fast and hunt for what's actually trending. Rooftop bars, hidden speakeasies, that gallery nobody's posted yet. Sleep is for the flight home.",
      vibes: ["Packed itinerary", "Nightlife", "Hidden gems", "Trend-aware"],
      trips: ["Tokyo", "Seoul", "NYC"],
    },
    zh: {
      name: "城市猎人",
      tagline: "把每一天塞满。永远找下一个。",
      description:
        "你节奏快，专找还没火的地方。屋顶酒吧、隐藏酒馆、还没被刷屏的小画廊。睡觉？回程飞机上再说。",
      vibes: ["满档行程", "夜生活", "隐藏地点", "潮流敏感"],
      trips: ["东京", "首尔", "纽约"],
    },
    promptEN:
      "Plan a packed, ambitious itinerary — 5–7 stops/day. Heavy emphasis on nightlife, rooftop bars, hidden speakeasies, trending neighborhoods, locally-loved spots (avoid top-10 tourist lists). Late starts ok; nights run long.",
    promptZH:
      "请安排紧凑、雄心勃勃的行程，每天5-7个停留点。重点放在夜生活、屋顶酒吧、隐藏酒馆、潮流街区、本地人才知道的小众地点（避开大众TOP10）。可以晚起，但夜场要长。",
  },
  cozy_drifter: {
    id: "cozy_drifter",
    emoji: "☕",
    gradient: "from-emerald-100 via-teal-100 to-sky-100",
    vector: { healing: 3, aesthetics: 2, food: 1 },
    en: {
      name: "The Cozy Drifter",
      tagline: "Bookstores, quiet streets, warm light.",
      description:
        "You came here to exhale. Independent bookstores, slow brunches, a tiny park most people walk past. The best souvenir is a feeling.",
      vibes: ["Bookstores", "Quiet neighborhoods", "Local cafes", "Healing"],
      trips: ["Copenhagen", "Kyoto", "Taipei"],
    },
    zh: {
      name: "沉睡治愈家",
      tagline: "书店、安静街巷、温暖灯光。",
      description:
        "你是来喘口气的。独立书店、慢悠悠的早午餐、大家路过却没注意的小公园。最好的纪念品是一种感觉。",
      vibes: ["书店", "安静街区", "本地咖啡馆", "治愈系"],
      trips: ["哥本哈根", "京都", "台北"],
    },
    promptEN:
      "Plan a gentle, low-stimulation itinerary. Independent bookstores, neighborhood cafes, small parks, quiet residential streets. 2–3 stops/day max. Avoid crowded landmarks and nightlife.",
    promptZH:
      "请安排温和、低刺激的行程。独立书店、街区咖啡馆、小公园、安静的居民区。每天最多2-3个停留点。避开人多地标和夜生活。",
  },
  culture_collector: {
    id: "culture_collector",
    emoji: "🏛️",
    gradient: "from-amber-200 via-stone-200 to-neutral-300",
    vector: { culture: 3, aesthetics: 1 },
    en: {
      name: "The Culture Collector",
      tagline: "Museums, history, every plaque read.",
      description:
        "You travel like a curator. Museums, historic quarters, architectural details, the story behind the building. You leave smarter than you arrived.",
      vibes: ["Museums", "History", "Architecture", "Educational"],
      trips: ["Rome", "Istanbul", "Athens"],
    },
    zh: {
      name: "文化收藏家",
      tagline: "博物馆、历史、每块说明牌都不放过。",
      description:
        "你像策展人一样旅行。博物馆、历史街区、建筑细节、每栋楼背后的故事。回去时比来时更博学。",
      vibes: ["博物馆", "历史", "建筑", "学习型"],
      trips: ["罗马", "伊斯坦布尔", "雅典"],
    },
    promptEN:
      "Plan a content-rich itinerary. Major museums, historic districts, architectural landmarks, heritage sites. Add short context notes per place. 3–4 stops/day so there's time to actually read and absorb.",
    promptZH:
      "请安排内容丰富的行程。大型博物馆、历史街区、建筑地标、文化遗产。每个地点附简短背景说明。每天3-4个停留点，留出细看时间。",
  },
  food_pilgrim: {
    id: "food_pilgrim",
    emoji: "🍜",
    gradient: "from-rose-200 via-orange-200 to-red-200",
    vector: { food: 3, spontaneity: 1, culture: 1 },
    en: {
      name: "The Food Pilgrim",
      tagline: "The trip is the meals.",
      description:
        "You plan the trip around the meals. Local markets, hole-in-the-wall noodles, the signature dish nobody travels for but should. Walking is just digestion.",
      vibes: ["Restaurants", "Markets", "Street food", "Culinary"],
      trips: ["Osaka", "Bangkok", "Singapore"],
    },
    zh: {
      name: "干饭朝圣者",
      tagline: "这趟旅行，就是为了那几顿饭。",
      description:
        "你的行程围着饭点转。本地市场、街边面馆、那家应该但还没火的招牌菜。走路只是为了消化。",
      vibes: ["餐厅", "市场", "街头小吃", "美食向"],
      trips: ["大阪", "曼谷", "新加坡"],
    },
    promptEN:
      "Plan around meals. Each day must include: a market or street-food crawl, a destination restaurant (locally-loved, not just touristy), and a dessert/coffee stop. Other activities walkable from the food spots.",
    promptZH:
      "请围绕用餐时间安排行程。每天必含：市场或街头小吃巡礼、一家本地人爱去的目的地餐厅、一个甜品/咖啡店。其他活动应在美食点附近步行可达。",
  },
  wild_explorer: {
    id: "wild_explorer",
    emoji: "🎒",
    gradient: "from-emerald-300 via-teal-300 to-amber-200",
    vector: { adventure: 3, spontaneity: 2, healing: 1 },
    en: {
      name: "The Wild Explorer",
      tagline: "Boots on, signal off.",
      description:
        "You came for the landscape, not the lobby. Trails, viewpoints, spontaneous detours, weather you have to dress for. The cities are just trailheads.",
      vibes: ["Hiking", "Nature", "Landscapes", "Spontaneous"],
      trips: ["Iceland", "Patagonia", "New Zealand"],
    },
    zh: {
      name: "户外野人",
      tagline: "穿上登山鞋，关掉信号。",
      description:
        "你来这里是为风景，不是酒店大堂。徒步、观景台、临时改路线、要换衣服才能扛得住的天气。城市只是登山口。",
      vibes: ["徒步", "自然", "壮阔风景", "随性"],
      trips: ["冰岛", "巴塔哥尼亚", "新西兰"],
    },
    promptEN:
      "Plan an outdoor-heavy itinerary. Hikes, viewpoints, scenic drives, day trips outside the city. 1–2 main outdoor activities per day with built-in flex time for weather and detours. Cities only as base camps.",
    promptZH:
      "请安排户外为主的行程。徒步、观景点、风景自驾、出城一日游。每天1-2个主要户外活动，留出弹性时间应对天气和绕路。城市只作为大本营。",
  },
  fantasy_explorer: {
    id: "fantasy_explorer",
    emoji: "✨",
    gradient: "from-violet-300 via-pink-200 to-cyan-200",
    vector: { fantasy: 3, aesthetics: 2 },
    en: {
      name: "The Fantasy Explorer",
      tagline: "Step into the storybook.",
      description:
        "You travel to enter another world. Anime pilgrimages, themed cafes, immersive art, places that feel like you've slipped through a portal. Whimsy beats efficiency.",
      vibes: ["Anime", "Themed", "Whimsical", "Immersive"],
      trips: ["Tokyo", "Edinburgh", "Theme parks"],
    },
    zh: {
      name: "二次元探险家",
      tagline: "踏进故事书里。",
      description:
        "你旅行是为了进入另一个世界。动漫圣地巡礼、主题咖啡馆、沉浸式艺术、那种让你觉得仿佛穿越了的地方。趣味 > 效率。",
      vibes: ["动漫", "主题感", "奇幻", "沉浸式"],
      trips: ["东京", "爱丁堡", "主题乐园"],
    },
    promptEN:
      "Plan a whimsical, world-building itinerary. Anime/film pilgrimage spots, themed cafes, immersive art (teamLab-style), unusual or storybook locations. Embrace detours for novelty over efficiency.",
    promptZH:
      "请安排奇幻、有世界观感的行程。动漫/电影圣地巡礼、主题咖啡馆、沉浸式艺术（teamLab风格）、不寻常或童话感的地点。新奇优先，效率次之。",
  },
  trend_chaser: {
    id: "trend_chaser",
    emoji: "🛍️",
    gradient: "from-rose-200 via-pink-300 to-fuchsia-300",
    vector: { luxury: 3, aesthetics: 2, nightlife: 2 },
    en: {
      name: "The Trend Chaser",
      tagline: "Concept stores, photogenic light, the front row.",
      description:
        "You travel like a magazine spread. Concept stores, designer cafes, photogenic neighborhoods, the boutique that just opened. Every frame is the cover.",
      vibes: ["Concept stores", "Photogenic cafes", "Luxury shopping", "Editorial"],
      trips: ["Seoul", "Milan", "LA"],
    },
    zh: {
      name: "网红打卡王",
      tagline: "买手店、出片光线、永远的第一排。",
      description:
        "你旅行像在拍杂志。买手店、设计师咖啡馆、出片街区、刚开的小众精品店。每一帧都是封面。",
      vibes: ["买手店", "出片咖啡馆", "高端购物", "杂志风"],
      trips: ["首尔", "米兰", "洛杉矶"],
    },
    promptEN:
      "Plan a stylish, photo-worthy itinerary. Concept stores, designer cafes, recently-opened boutiques, photogenic neighborhoods, rooftop dinners. 4–5 stops/day with shopping built in. Every place should look great on camera.",
    promptZH:
      "请安排时髦、出片的行程。买手店、设计师咖啡馆、新开的小众店、出片街区、屋顶晚餐。每天4-5个停留点，含购物。每个地点都要上镜。",
  },
  zen_nomad: {
    id: "zen_nomad",
    emoji: "🧘",
    gradient: "from-stone-200 via-sky-100 to-emerald-100",
    vector: { healing: 3, culture: 1, aesthetics: 1 },
    en: {
      name: "The Zen Nomad",
      tagline: "Quiet temples, mountain air, intentional days.",
      description:
        "You travel inward. Wellness, temples, nature retreats, mornings that start with stretching not scrolling. You measure trips by how rested you feel after.",
      vibes: ["Wellness", "Temples", "Nature retreats", "Intentional"],
      trips: ["Bali", "Kyoto", "Swiss Alps"],
    },
    zh: {
      name: "佛系旅人",
      tagline: "安静的寺庙、山间空气、有意识的每一天。",
      description:
        "你向内旅行。养生、寺庙、自然静修、早起先伸展不刷手机。你用回来后多放松来衡量一趟旅行。",
      vibes: ["养生", "寺庙", "山林静修", "有意识"],
      trips: ["巴厘岛", "京都", "瑞士阿尔卑斯"],
    },
    promptEN:
      "Plan a calm, restorative itinerary. Temples, gardens, hot springs, nature walks, wellness studios. 2 main activities/day with long open afternoons. Avoid nightlife and crowds entirely.",
    promptZH:
      "请安排安静、修复型的行程。寺庙、园林、温泉、自然散步、养生工作室。每天2个主要活动，下午留大段空闲。完全避开夜生活和人群。",
  },
  chaos_navigator: {
    id: "chaos_navigator",
    emoji: "🎉",
    gradient: "from-yellow-200 via-pink-300 to-cyan-300",
    vector: { pace: 3, spontaneity: 3, nightlife: 2, adventure: 1 },
    en: {
      name: "The Chaos Navigator",
      tagline: "Sleep is optional. Stories are mandatory.",
      description:
        "You travel like the day owes you something. Maximum stops, midnight detours, spontaneous yes-to-everything energy. The post-trip nap is a sport.",
      vibes: ["Sleep is optional", "Spontaneous", "Maximum density", "Story-rich"],
      trips: ["Tokyo", "Hong Kong", "Las Vegas"],
    },
    zh: {
      name: "快乐特种兵",
      tagline: "睡觉可选。故事必须有。",
      description:
        "你旅行像跟时间打仗。最多的停留、半夜的临时绕路、什么都说Yes的能量。回家补觉是另一项运动。",
      vibes: ["不睡觉", "随性", "极限密度", "故事多"],
      trips: ["东京", "香港", "拉斯维加斯"],
    },
    promptEN:
      "Plan a maximum-density itinerary. 6–8 stops/day, late-night included. Mix anchor activities with built-in spontaneity ('then wander wherever it takes you'). High-energy, story-generating, slightly chaotic. No rest blocks.",
    promptZH:
      "请安排极限密度行程。每天6-8个停留点，含深夜活动。固定锚点活动 + 留白随性时段（接下来就跟着感觉走）。高能量、出故事、略带混乱。不留休息块。",
  },
};

const ARCHETYPE_IDS = Object.keys(ARCHETYPES) as ArchetypeId[];

// -----------------------------------------------------------------------------
// 10 questions. Each option contributes to one or more dimensions. The combined
// vector is then matched to archetype vectors. The "letter" labels (A/B/C/D)
// are kept identical to the source spec for traceability.
// -----------------------------------------------------------------------------
type Option = {
  letter: "A" | "B" | "C" | "D";
  en: string;
  zh: string;
  dims: DimVec;
};

type Question = {
  id: string;
  en: string;
  zh: string;
  options: Option[];
};

const QUESTIONS: Question[] = [
  {
    id: "alarm",
    en: "Your alarm rings in a new city. What happens next?",
    zh: "在陌生城市醒来后的第一件事是？",
    options: [
      {
        letter: "A",
        en: "I open the curtains immediately for the golden morning light",
        zh: "立刻拉开窗帘看晨光",
        dims: { aesthetics: 2, healing: 1 },
      },
      {
        letter: "B",
        en: "I already have 6 places pinned before breakfast",
        zh: "早餐前已经规划好6个地点",
        dims: { pace: 2, culture: 1 },
      },
      {
        letter: "C",
        en: "I wander outside with no plan and trust the vibe",
        zh: "不做计划直接出门乱逛",
        dims: { spontaneity: 2, adventure: 1 },
      },
      {
        letter: "D",
        en: "I stay in bed another 20 minutes — vacations are for healing",
        zh: "再赖床20分钟，旅行就是来治愈自己的",
        dims: { healing: 2 },
      },
    ],
  },
  {
    id: "main_character",
    en: "Which travel moment feels the most \"main character\" to you?",
    zh: "哪种旅行瞬间最像电影主角？",
    options: [
      {
        letter: "A",
        en: "Walking beside the river at sunset",
        zh: "日落时沿河散步",
        dims: { aesthetics: 2, healing: 1 },
      },
      {
        letter: "B",
        en: "Entering a buzzing night market full of smells and sounds",
        zh: "走进热闹夜市",
        dims: { food: 2, nightlife: 1, spontaneity: 1 },
      },
      {
        letter: "C",
        en: "Finding a tiny hidden bookstore or cafe by accident",
        zh: "偶然发现隐藏书店或咖啡馆",
        dims: { aesthetics: 1, healing: 1, culture: 1 },
      },
      {
        letter: "D",
        en: "Standing above the city skyline at night",
        zh: "夜晚俯瞰整座城市",
        dims: { nightlife: 2, luxury: 1 },
      },
    ],
  },
  {
    id: "camera_roll",
    en: "Your camera roll after a trip mostly contains…",
    zh: "旅行结束后，你手机里最多的照片是？",
    options: [
      { letter: "A", en: "Food photos", zh: "美食照片", dims: { food: 2 } },
      {
        letter: "B",
        en: "Aesthetic corners and pretty lighting",
        zh: "氛围感角落和漂亮光影",
        dims: { aesthetics: 2 },
      },
      {
        letter: "C",
        en: "Random chaotic moments with friends",
        zh: "和朋友的混乱抓拍",
        dims: { spontaneity: 2, pace: 1 },
      },
      {
        letter: "D",
        en: "Buildings, museums, and cultural details",
        zh: "建筑、博物馆和文化细节",
        dims: { culture: 2 },
      },
    ],
  },
  {
    id: "free_day",
    en: "Someone gives you one completely free day abroad. You…",
    zh: "如果在国外突然多出一整天空闲时间，你会？",
    options: [
      {
        letter: "A",
        en: "Hunt for hidden local spots online",
        zh: "疯狂搜本地隐藏地点",
        dims: { adventure: 1, spontaneity: 1, culture: 1 },
      },
      {
        letter: "B",
        en: "Sit in a cafe for hours just watching the city",
        zh: "在咖啡馆坐一下午看街景",
        dims: { healing: 2, aesthetics: 1 },
      },
      {
        letter: "C",
        en: "Try to fit 12 attractions into one day 😭",
        zh: "一天冲12个景点😭",
        dims: { pace: 3 },
      },
      {
        letter: "D",
        en: "Take a train somewhere random",
        zh: "随机坐车去另一个地方",
        dims: { spontaneity: 2, adventure: 1 },
      },
    ],
  },
  {
    id: "hotel_view",
    en: "Which hotel view would instantly heal your soul?",
    zh: "哪种酒店窗景会瞬间治愈你？",
    options: [
      {
        letter: "A",
        en: "Neon city lights",
        zh: "霓虹城市夜景",
        dims: { nightlife: 2, luxury: 1 },
      },
      {
        letter: "B",
        en: "Ocean waves and sunset",
        zh: "海景和夕阳",
        dims: { aesthetics: 2, healing: 1 },
      },
      {
        letter: "C",
        en: "Quiet mountain fog",
        zh: "安静山景和雾气",
        dims: { healing: 2, adventure: 1 },
      },
      {
        letter: "D",
        en: "Old European streets below",
        zh: "欧洲老街景色",
        dims: { culture: 2, aesthetics: 1 },
      },
    ],
  },
  {
    id: "souvenir",
    en: "Your ideal travel souvenir is…",
    zh: "你最想带回家的旅行纪念品是？",
    options: [
      {
        letter: "A",
        en: "Handmade local crafts",
        zh: "当地手工艺品",
        dims: { culture: 2 },
      },
      {
        letter: "B",
        en: "Snacks and food you can't find at home",
        zh: "家乡买不到的零食",
        dims: { food: 2 },
      },
      {
        letter: "C",
        en: "Vintage postcards or old books",
        zh: "复古明信片或旧书",
        dims: { culture: 1, aesthetics: 1, fantasy: 1 },
      },
      {
        letter: "D",
        en: "Fashion pieces from local brands",
        zh: "当地潮牌或服饰",
        dims: { luxury: 2, aesthetics: 1 },
      },
    ],
  },
  {
    id: "disaster",
    en: "Which travel disaster sounds the LEAST terrible?",
    zh: "以下哪种旅行意外你最能接受？",
    options: [
      {
        letter: "A",
        en: "Missing the train because you found a cute alley",
        zh: "因为乱逛错过火车",
        dims: { spontaneity: 2, aesthetics: 1 },
      },
      {
        letter: "B",
        en: "Walking 30,000 steps in one day",
        zh: "一天暴走3万步",
        dims: { pace: 2, adventure: 1 },
      },
      {
        letter: "C",
        en: "Spending way too much money on food",
        zh: "为了吃花太多钱",
        dims: { food: 2, luxury: 1 },
      },
      {
        letter: "D",
        en: "Getting lost but discovering something amazing",
        zh: "迷路却发现神奇地点",
        dims: { spontaneity: 2, fantasy: 1, adventure: 1 },
      },
    ],
  },
  {
    id: "soundtrack",
    en: "If your trip had a soundtrack, it would be…",
    zh: "如果你的旅行有BGM，会是哪种感觉？",
    options: [
      {
        letter: "A",
        en: "Soft indie playlist",
        zh: "温柔 indie 音乐",
        dims: { aesthetics: 1, healing: 2 },
      },
      {
        letter: "B",
        en: "Fast electronic / night-drive music",
        zh: "深夜电子感",
        dims: { nightlife: 2, pace: 1 },
      },
      {
        letter: "C",
        en: "Jazz or lo-fi cafe music",
        zh: "爵士或咖啡馆 lo-fi",
        dims: { healing: 1, aesthetics: 1, culture: 1 },
      },
      {
        letter: "D",
        en: "Epic cinematic soundtrack",
        zh: "电影大片配乐",
        dims: { fantasy: 2, adventure: 1 },
      },
    ],
  },
  {
    id: "tiktok",
    en: "Which travel TikTok would you watch immediately?",
    zh: "你会立刻点开哪种旅行视频？",
    options: [
      {
        letter: "A",
        en: "\"Hidden cafes nobody talks about\"",
        zh: "\"没人知道的小众咖啡馆\"",
        dims: { aesthetics: 1, healing: 1, food: 1 },
      },
      {
        letter: "B",
        en: "\"Everything I ate in 24 hours\"",
        zh: "\"24小时吃了什么\"",
        dims: { food: 2 },
      },
      {
        letter: "C",
        en: "\"Ultimate 3-day itinerary optimization\"",
        zh: "\"极限特种兵行程\"",
        dims: { pace: 3 },
      },
      {
        letter: "D",
        en: "\"Most magical places that feel unreal\"",
        zh: "\"像异世界一样的地方\"",
        dims: { fantasy: 2, aesthetics: 1 },
      },
    ],
  },
  {
    id: "trip_end",
    en: "At the end of a trip, what matters most to you?",
    zh: "一趟旅行结束后，你最在意的是？",
    options: [
      {
        letter: "A",
        en: "\"I saw beautiful things.\"",
        zh: "\"我看到了很多美好的东西。\"",
        dims: { aesthetics: 2 },
      },
      {
        letter: "B",
        en: "\"I experienced something unforgettable.\"",
        zh: "\"我经历了难忘的体验。\"",
        dims: { adventure: 1, fantasy: 1, spontaneity: 1 },
      },
      {
        letter: "C",
        en: "\"I learned something meaningful.\"",
        zh: "\"我真正了解了一个地方。\"",
        dims: { culture: 2 },
      },
      {
        letter: "D",
        en: "\"I felt more alive.\"",
        zh: "\"我感觉自己重新活过来了。\"",
        dims: { adventure: 2, healing: 1 },
      },
    ],
  },
];

// -----------------------------------------------------------------------------
// Scoring: aggregate dims across answers, dot-product against each archetype
// vector, return ranked archetypes. Hybrid trigger when secondary >= 65% of
// primary AND not a near-tie (we want a clear leader).
// -----------------------------------------------------------------------------
function scoreArchetypes(answers: Option[]): { id: ArchetypeId; score: number }[] {
  const userVec: Record<Dimension, number> = {
    aesthetics: 0, adventure: 0, food: 0, culture: 0, luxury: 0,
    spontaneity: 0, pace: 0, nightlife: 0, healing: 0, fantasy: 0,
  };
  for (const a of answers) {
    for (const k in a.dims) {
      const dim = k as Dimension;
      userVec[dim] = (userVec[dim] ?? 0) + (a.dims[dim] ?? 0);
    }
  }
  // Cosine similarity rather than raw dot product. Without this, archetypes
  // with longer/heavier vectors (Chaos Navigator: 4 dims) dominate over
  // narrow ones (Fantasy Explorer: 2 dims). Cosine normalizes for magnitude
  // so each archetype competes on directional fit.
  let userMag = 0;
  for (const k in userVec) userMag += (userVec[k as Dimension] ?? 0) ** 2;
  userMag = Math.sqrt(userMag);

  // Scale cosine into a comparable integer-ish range (0..100) so the
  // hybrid-threshold absolute floors (>=6 etc.) keep working naturally.
  const SCALE = 100;
  const ranked = ARCHETYPE_IDS.map((id) => {
    const vec = ARCHETYPES[id].vector;
    let dot = 0;
    let archMag = 0;
    for (const k in vec) {
      const w = vec[k as Dimension] ?? 0;
      dot += w * (userVec[k as Dimension] ?? 0);
      archMag += w * w;
    }
    archMag = Math.sqrt(archMag);
    const cos = userMag > 0 && archMag > 0 ? dot / (userMag * archMag) : 0;
    return { id, score: Math.round(cos * SCALE) };
  }).sort((a, b) => b.score - a.score);
  return ranked;
}

const COPY = {
  en: {
    intro: {
      eyebrow: "Travel quiz",
      title: "What's your travel style?",
      subtitle: "10 quick questions. We'll match you to a travel personality and pre-fill your itinerary brief.",
      cta: "Start the quiz",
      duration: "~60 seconds",
    },
    progress: (i: number, n: number) => `Question ${i} of ${n}`,
    back: "Back",
    result: {
      eyebrow: "Your travel style",
      with: "with",
      tendencies: "tendencies",
      vibesLabel: "Vibes",
      tripsLabel: "Perfect trips",
      retake: "Retake quiz",
      generate: "Generate my itinerary",
    },
  },
  zh: {
    intro: {
      eyebrow: "旅行小测",
      title: "你的旅行风格是？",
      subtitle: "10道小题。我们帮你匹配一个旅行人格，并预填到行程备注里。",
      cta: "开始测试",
      duration: "约60秒",
    },
    progress: (i: number, n: number) => `第 ${i} / ${n} 题`,
    back: "上一题",
    result: {
      eyebrow: "你的旅行风格",
      with: "带有",
      tendencies: "倾向",
      vibesLabel: "关键词",
      tripsLabel: "推荐目的地",
      retake: "重新测试",
      generate: "生成我的行程",
    },
  },
} as const;

type Phase = "intro" | "questions" | "result";

export type QuizResult = {
  archetypeId: ArchetypeId;
  secondaryArchetypeId?: ArchetypeId;
  /** Plain-text block ready to be injected into the itinerary draft prompt. */
  notes: string;
  /** Display name in the active language (includes "with X tendencies" if hybrid). */
  name: string;
};

function buildNotes(
  primary: Archetype,
  secondary: Archetype | null,
  language: LanguageCode,
): string {
  const isZh = language === "zh";
  const pName = isZh ? primary.zh.name : primary.en.name;
  const pPrompt = isZh ? primary.promptZH : primary.promptEN;
  if (!secondary) {
    return isZh
      ? `旅行者风格：${pName}。\n${pPrompt}`
      : `Traveler personality: ${pName}.\n${pPrompt}`;
  }
  const sName = isZh ? secondary.zh.name : secondary.en.name;
  const sPrompt = isZh ? secondary.promptZH : secondary.promptEN;
  return isZh
    ? `旅行者风格：${pName}（带有${sName}倾向）。\n主风格：${pPrompt}\n次要倾向：${sPrompt}`
    : `Traveler personality: ${pName} with ${sName} tendencies.\nPrimary style: ${pPrompt}\nSecondary leaning: ${sPrompt}`;
}

export function TravelQuiz({
  open,
  language,
  onClose,
  onComplete,
}: {
  open: boolean;
  language: LanguageCode;
  onClose: () => void;
  onComplete: (result: QuizResult) => void;
}) {
  const copy = COPY[language === "zh" ? "zh" : "en"];
  const [phase, setPhase] = useState<Phase>("intro");
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<Option[]>([]);

  // Reset every time the modal opens.
  useEffect(() => {
    if (open) {
      setPhase("intro");
      setQIndex(0);
      setAnswers([]);
    }
  }, [open]);

  // Compute primary + (optional) secondary.
  const { primary, secondary } = useMemo(() => {
    if (answers.length === 0) {
      return { primary: ARCHETYPES.sunset_wanderer, secondary: null as Archetype | null };
    }
    const ranked = scoreArchetypes(answers);
    const primaryId = ranked[0].id;
    const primaryScore = ranked[0].score;
    const secondaryEntry = ranked[1];
    // Hybrid only inside a "meaningful but not too close" band on the
    // 0..100 cosine-scaled score. Primary must clearly lead, but the
    // secondary must be a real contender — not noise, not a tie.
    const ratio =
      primaryScore > 0 ? secondaryEntry.score / primaryScore : 0;
    const showSecondary =
      secondaryEntry &&
      secondaryEntry.score >= 50 &&
      ratio >= 0.75 &&
      ratio <= 0.95 &&
      primaryScore - secondaryEntry.score >= 4;
    return {
      primary: ARCHETYPES[primaryId],
      secondary: showSecondary ? ARCHETYPES[secondaryEntry.id] : null,
    };
  }, [answers]);

  const primaryCopy = language === "zh" ? primary.zh : primary.en;
  const secondaryCopy = secondary ? (language === "zh" ? secondary.zh : secondary.en) : null;

  const handleAnswer = (option: Option) => {
    const next = [...answers, option];
    setAnswers(next);
    if (qIndex + 1 >= QUESTIONS.length) {
      setPhase("result");
    } else {
      setQIndex((i) => i + 1);
    }
  };

  const handleBack = () => {
    if (qIndex === 0) {
      setPhase("intro");
      return;
    }
    setAnswers((a) => a.slice(0, -1));
    setQIndex((i) => i - 1);
  };

  const handleGenerate = () => {
    const notes = buildNotes(primary, secondary, language);
    const displayName = secondaryCopy
      ? `${primaryCopy.name} ${language === "zh" ? `· 带${secondaryCopy.name}倾向` : `with ${secondaryCopy.name} tendencies`}`
      : primaryCopy.name;
    onComplete({
      archetypeId: primary.id,
      secondaryArchetypeId: secondary?.id,
      notes,
      name: displayName,
    });
  };

  const handleRetake = () => {
    setPhase("intro");
    setQIndex(0);
    setAnswers([]);
  };

  const currentQ = QUESTIONS[qIndex];

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent
        className="max-w-lg p-0 overflow-hidden gap-0"
        data-testid="travel-quiz"
      >
        <DialogTitle className="sr-only">{copy.intro.title}</DialogTitle>
        <DialogDescription className="sr-only">{copy.intro.subtitle}</DialogDescription>

        {phase === "questions" && (
          <div className="h-1 bg-muted">
            <motion.div
              className="h-full bg-primary"
              initial={false}
              animate={{ width: `${((qIndex + 1) / QUESTIONS.length) * 100}%` }}
              transition={{ type: "spring", stiffness: 220, damping: 28 }}
            />
          </div>
        )}

        <div className="p-6 sm:p-8 min-h-[480px] flex flex-col">
          <AnimatePresence mode="wait">
            {phase === "intro" && (
              <motion.div
                key="intro"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.25 }}
                className="flex-1 flex flex-col items-center text-center justify-center gap-5"
              >
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 via-pink-200 to-amber-100 flex items-center justify-center text-4xl shadow-sm">
                  ✨
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                    {copy.intro.eyebrow}
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-serif font-bold">
                    {copy.intro.title}
                  </h2>
                  <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                    {copy.intro.subtitle}
                  </p>
                </div>
                <Button
                  size="lg"
                  className="gap-2 h-12 px-8 text-base font-semibold"
                  onClick={() => {
                    setPhase("questions");
                    setQIndex(0);
                    setAnswers([]);
                  }}
                  data-testid="quiz-start"
                >
                  <Sparkles className="w-4 h-4" />
                  {copy.intro.cta}
                </Button>
                <p className="text-xs text-muted-foreground">{copy.intro.duration}</p>
              </motion.div>
            )}

            {phase === "questions" && currentQ && (
              <motion.div
                key={`q-${qIndex}`}
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.25 }}
                className="flex-1 flex flex-col gap-5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {copy.progress(qIndex + 1, QUESTIONS.length)}
                  </p>
                  <button
                    type="button"
                    onClick={handleBack}
                    className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
                    data-testid="quiz-back"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    {copy.back}
                  </button>
                </div>
                <h3 className="text-xl sm:text-2xl font-serif font-semibold leading-tight">
                  {language === "zh" ? currentQ.zh : currentQ.en}
                </h3>
                <div className="flex flex-col gap-2.5">
                  {currentQ.options.map((opt, i) => (
                    <motion.button
                      key={`${currentQ.id}-${opt.letter}`}
                      type="button"
                      onClick={() => handleAnswer(opt)}
                      className="w-full text-left px-4 py-3 rounded-xl border border-border bg-card hover:bg-accent hover:border-primary/50 transition-colors text-sm sm:text-base font-medium flex items-start gap-3"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.98 }}
                      data-testid={`quiz-option-${qIndex}-${i}`}
                    >
                      <span className="text-xs font-bold text-primary mt-0.5 shrink-0">
                        {opt.letter}
                      </span>
                      <span>{language === "zh" ? opt.zh : opt.en}</span>
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            )}

            {phase === "result" && (
              <motion.div
                key="result"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.35, type: "spring", stiffness: 180, damping: 22 }}
                className="flex-1 flex flex-col gap-5"
                data-testid="quiz-result"
              >
                <div
                  className={`relative rounded-2xl p-6 bg-gradient-to-br ${primary.gradient} text-center overflow-hidden`}
                >
                  <motion.div
                    initial={{ scale: 0, rotate: -20 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ delay: 0.15, type: "spring", stiffness: 220, damping: 14 }}
                    className="text-6xl mb-3"
                  >
                    {primary.emoji}
                  </motion.div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-foreground/70">
                    {copy.result.eyebrow}
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-serif font-bold text-foreground mt-1">
                    {primaryCopy.name}
                  </h2>
                  {secondaryCopy && (
                    <p className="text-sm font-medium text-foreground/70 mt-1">
                      {language === "zh"
                        ? `带 ${secondaryCopy.name} ${copy.result.tendencies}`
                        : `${copy.result.with} ${secondaryCopy.name} ${copy.result.tendencies}`}
                    </p>
                  )}
                  <p className="text-sm font-medium text-foreground/80 mt-2 italic">
                    "{primaryCopy.tagline}"
                  </p>
                </div>

                <p className="text-sm text-foreground/80 leading-relaxed px-1">
                  {primaryCopy.description}
                </p>

                <div className="px-1 space-y-1.5" role="group" aria-labelledby="quiz-vibes-label">
                  <p
                    id="quiz-vibes-label"
                    className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    {copy.result.vibesLabel}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {primaryCopy.vibes.map((v) => (
                      <span
                        key={v}
                        className="text-xs px-2.5 py-1 rounded-full bg-secondary text-secondary-foreground font-medium"
                      >
                        {v}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="px-1 space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {copy.result.tripsLabel}
                  </p>
                  <p className="text-sm text-foreground/80 font-medium">
                    {primaryCopy.trips.join(" · ")}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 mt-auto pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleRetake}
                    className="gap-2"
                    data-testid="quiz-retake"
                  >
                    <RotateCcw className="w-4 h-4" />
                    {copy.result.retake}
                  </Button>
                  <Button
                    type="button"
                    onClick={handleGenerate}
                    className="gap-2 flex-1 font-semibold"
                    data-testid="quiz-generate"
                  >
                    <Wand2 className="w-4 h-4" />
                    {copy.result.generate}
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </DialogContent>
    </Dialog>
  );
}
