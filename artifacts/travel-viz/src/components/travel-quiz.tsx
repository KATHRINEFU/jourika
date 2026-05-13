import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Sparkles, ChevronLeft, RotateCcw, Wand2 } from "lucide-react";
import type { LanguageCode } from "@/lib/languages";

type ArchetypeId =
  | "sunset_wanderer"
  | "urban_hunter"
  | "cozy_drifter"
  | "culture_collector"
  | "food_pilgrim"
  | "fantasy_explorer";

type Archetype = {
  id: ArchetypeId;
  emoji: string;
  gradient: string;
  en: { name: string; tagline: string; description: string; vibes: string[] };
  zh: { name: string; tagline: string; description: string; vibes: string[] };
  /** Plain-text block injected into the itinerary draft prompt as Travel Notes. */
  promptEN: string;
  promptZH: string;
};

const ARCHETYPES: Record<ArchetypeId, Archetype> = {
  sunset_wanderer: {
    id: "sunset_wanderer",
    emoji: "🌅",
    gradient: "from-orange-200 via-pink-200 to-amber-100",
    en: {
      name: "The Sunset Wanderer",
      tagline: "Slow days, golden hours, soft moments.",
      description:
        "You travel to feel things. Aesthetic cafes, rooftop sunsets, a notebook in your bag. You'd rather walk one neighborhood deeply than tick off ten landmarks.",
      vibes: ["Slow travel", "Golden hour", "Aesthetic cafes", "Emotional"],
    },
    zh: {
      name: "日落漫游者",
      tagline: "慢节奏，金色时刻，柔软瞬间。",
      description:
        "你旅行是为了感受。你爱有氛围的咖啡馆、屋顶的夕阳、随身的小本子。比起打卡十个景点，你更愿意慢慢逛透一个街区。",
      vibes: ["慢旅行", "黄昏时刻", "氛围咖啡馆", "情绪向"],
    },
    promptEN:
      "Traveler personality: The Sunset Wanderer. Plan for a slow, emotional pace. Favor aesthetic cafes, golden-hour viewpoints, walkable neighborhoods, and unhurried mornings. No more than 3 stops per day. Prioritize mood over checklist.",
    promptZH:
      "旅行者风格：日落漫游者。请安排慢节奏、情绪向的行程。偏爱有氛围的咖啡馆、黄昏时刻的观景点、可步行的街区、悠闲的早晨。每天不超过3个停留点。氛围优先于清单。",
  },
  urban_hunter: {
    id: "urban_hunter",
    emoji: "🌆",
    gradient: "from-fuchsia-300 via-purple-300 to-indigo-300",
    en: {
      name: "The Urban Hunter",
      tagline: "Pack the day. Find what's next.",
      description:
        "You move fast and hunt for what's actually trending. Rooftop bars, hidden speakeasies, that gallery nobody's posted yet. Sleep is for the flight home.",
      vibes: ["Packed itinerary", "Nightlife", "Hidden gems", "Trend-aware"],
    },
    zh: {
      name: "城市猎人",
      tagline: "把每一天塞满。永远找下一个。",
      description:
        "你节奏快，专找还没火的地方。屋顶酒吧、隐藏酒馆、还没被刷屏的小画廊。睡觉？回程飞机上再说。",
      vibes: ["满档行程", "夜生活", "隐藏地点", "潮流敏感"],
    },
    promptEN:
      "Traveler personality: The Urban Hunter. Plan an ambitious, packed itinerary — 5–7 stops per day. Heavy emphasis on nightlife, rooftop bars, hidden speakeasies, trending neighborhoods, and locally-loved spots that aren't on top-10 tourist lists. Late starts ok; nights run long.",
    promptZH:
      "旅行者风格：城市猎人。请安排紧凑、雄心勃勃的行程，每天5-7个停留点。重点放在夜生活、屋顶酒吧、隐藏酒馆、潮流街区、本地人才知道的小众地点（避开大众TOP10）。可以晚起，但夜场要长。",
  },
  cozy_drifter: {
    id: "cozy_drifter",
    emoji: "📚",
    gradient: "from-emerald-200 via-teal-200 to-sky-200",
    en: {
      name: "The Cozy Drifter",
      tagline: "Bookstores, quiet streets, warm light.",
      description:
        "You came here to exhale. Independent bookstores, a slow brunch, a tiny park most people walk past. The best souvenir is a feeling.",
      vibes: ["Bookstores", "Quiet neighborhoods", "Local cafes", "Healing"],
    },
    zh: {
      name: "治愈漂流家",
      tagline: "书店、安静街巷、温暖灯光。",
      description:
        "你是来喘口气的。独立书店、慢慢吃的早午餐、大家路过却没注意的小公园。最好的纪念品是一种感觉。",
      vibes: ["书店", "安静街区", "本地咖啡馆", "治愈系"],
    },
    promptEN:
      "Traveler personality: The Cozy Drifter. Plan a gentle, low-stimulation itinerary. Prioritize independent bookstores, neighborhood cafes, small parks, quiet residential streets. 2–3 stops per day max. Avoid crowded landmarks and nightlife.",
    promptZH:
      "旅行者风格：治愈漂流家。请安排温和、低刺激的行程。优先独立书店、街区咖啡馆、小公园、安静的居民区街道。每天最多2-3个停留点。避开人多的地标和夜生活。",
  },
  culture_collector: {
    id: "culture_collector",
    emoji: "🏛️",
    gradient: "from-amber-200 via-stone-200 to-neutral-300",
    en: {
      name: "The Culture Collector",
      tagline: "Museums, history, every plaque read.",
      description:
        "You travel like a curator. Museums, historic quarters, architectural details, the story behind the building. You leave smarter than you arrived.",
      vibes: ["Museums", "History", "Architecture", "Educational"],
    },
    zh: {
      name: "文化收藏家",
      tagline: "博物馆、历史、每块说明牌都不放过。",
      description:
        "你像策展人一样旅行。博物馆、历史街区、建筑细节、每栋楼背后的故事。回去时比来时更博学。",
      vibes: ["博物馆", "历史", "建筑", "学习型"],
    },
    promptEN:
      "Traveler personality: The Culture Collector. Plan a content-rich itinerary. Prioritize major museums, historic districts, architectural landmarks, heritage sites. Include short context notes about each place. Pace it 3–4 stops per day so there's time to actually read and absorb.",
    promptZH:
      "旅行者风格：文化收藏家。请安排内容丰富的行程。优先大型博物馆、历史街区、建筑地标、文化遗产。每个地点附带简短背景说明。每天3-4个停留点，留出时间细看和吸收。",
  },
  food_pilgrim: {
    id: "food_pilgrim",
    emoji: "🍜",
    gradient: "from-rose-200 via-orange-200 to-red-200",
    en: {
      name: "The Food Pilgrim",
      tagline: "The trip is the meals.",
      description:
        "You plan the trip around the meals. Local markets, hole-in-the-wall noodles, the signature dish nobody travels for but should. Walking is just digestion.",
      vibes: ["Restaurants", "Markets", "Street food", "Culinary"],
    },
    zh: {
      name: "美食朝圣者",
      tagline: "这趟旅行，就是为了那几顿饭。",
      description:
        "你的行程围着饭点转。本地市场、街边面馆、那家应该但还没火的招牌菜。走路只是为了消化。",
      vibes: ["餐厅", "市场", "街头小吃", "美食向"],
    },
    promptEN:
      "Traveler personality: The Food Pilgrim. Plan the itinerary around meals. Each day must include: a market or street-food crawl, a destination restaurant (well-loved by locals, not just tourists), and a dessert/coffee stop. Other activities should be walkable from the food spots.",
    promptZH:
      "旅行者风格：美食朝圣者。请围绕用餐时间安排行程。每天必须包含：一个市场或街头小吃巡礼、一家目的地餐厅（本地人爱去的，不只是游客）、一个甜点/咖啡店。其他活动应该在美食点附近步行可达。",
  },
  fantasy_explorer: {
    id: "fantasy_explorer",
    emoji: "✨",
    gradient: "from-violet-300 via-pink-200 to-cyan-200",
    en: {
      name: "The Fantasy Explorer",
      tagline: "Step into the storybook.",
      description:
        "You travel to enter another world. Anime pilgrimages, themed cafes, immersive art, places that feel like you've slipped through a portal. Whimsy > efficiency.",
      vibes: ["Anime", "Themed", "Whimsical", "Immersive"],
    },
    zh: {
      name: "幻想探险家",
      tagline: "踏进故事书里。",
      description:
        "你旅行是为了进入另一个世界。动漫圣地巡礼、主题咖啡馆、沉浸式艺术、那种让你觉得仿佛穿越了的地方。趣味 > 效率。",
      vibes: ["动漫", "主题感", "奇幻", "沉浸式"],
    },
    promptEN:
      "Traveler personality: The Fantasy Explorer. Plan a whimsical, world-building itinerary. Prioritize anime/film pilgrimage spots, themed cafes, immersive art installations (teamLab-style), unusual or storybook-feeling locations. Embrace detours for novelty over efficiency.",
    promptZH:
      "旅行者风格：幻想探险家。请安排奇幻、有世界观感的行程。优先动漫/电影圣地巡礼、主题咖啡馆、沉浸式艺术装置（teamLab风格）、不寻常或童话感的地点。新奇优先，效率次之。",
  },
};

type Question = {
  id: string;
  en: { prompt: string; options: { label: string; archetype: ArchetypeId }[] };
  zh: { prompt: string; options: { label: string; archetype: ArchetypeId }[] };
};

const QUESTIONS: Question[] = [
  {
    id: "morning",
    en: {
      prompt: "Your ideal travel morning:",
      options: [
        { label: "Sunrise at a quiet cafe", archetype: "sunset_wanderer" },
        { label: "Up early — 5 stops before noon", archetype: "urban_hunter" },
        { label: "Wandering with no plan, finding a bookstore", archetype: "cozy_drifter" },
        { label: "Sleep in, late brunch at a famous spot", archetype: "food_pilgrim" },
      ],
    },
    zh: {
      prompt: "你理想的旅行早晨：",
      options: [
        { label: "在安静咖啡馆看日出", archetype: "sunset_wanderer" },
        { label: "早起 — 中午前打卡5个地方", archetype: "urban_hunter" },
        { label: "漫无目的地走，撞进一家书店", archetype: "cozy_drifter" },
        { label: "睡到自然醒，去网红店吃早午餐", archetype: "food_pilgrim" },
      ],
    },
  },
  {
    id: "post",
    en: {
      prompt: "Which photo would you post first?",
      options: [
        { label: "Steaming bowl of street-food noodles", archetype: "food_pilgrim" },
        { label: "Glowing skyline from a rooftop bar", archetype: "urban_hunter" },
        { label: "Cozy bookstore corner, warm light", archetype: "cozy_drifter" },
        { label: "Anime pilgrimage spot or themed cafe", archetype: "fantasy_explorer" },
        { label: "Detail shot of an old museum / building", archetype: "culture_collector" },
      ],
    },
    zh: {
      prompt: "你会先发哪张照片？",
      options: [
        { label: "热气腾腾的街边面", archetype: "food_pilgrim" },
        { label: "屋顶酒吧看到的灯火城市", archetype: "urban_hunter" },
        { label: "书店角落，温暖灯光", archetype: "cozy_drifter" },
        { label: "动漫圣地或主题咖啡馆", archetype: "fantasy_explorer" },
        { label: "老建筑/博物馆的细节特写", archetype: "culture_collector" },
      ],
    },
  },
  {
    id: "evening",
    en: {
      prompt: "Pick a dream evening:",
      options: [
        { label: "Rooftop nightlife, cocktails, neon", archetype: "urban_hunter" },
        { label: "Riverside walk at golden hour", archetype: "sunset_wanderer" },
        { label: "Tiny jazz bar or live-music speakeasy", archetype: "urban_hunter" },
        { label: "Night market food crawl", archetype: "food_pilgrim" },
        { label: "Themed exhibition / immersive art at night", archetype: "fantasy_explorer" },
        { label: "Quiet hotel, book, room service", archetype: "cozy_drifter" },
      ],
    },
    zh: {
      prompt: "选一个理想的夜晚：",
      options: [
        { label: "屋顶夜生活，鸡尾酒，霓虹", archetype: "urban_hunter" },
        { label: "黄昏时分沿河散步", archetype: "sunset_wanderer" },
        { label: "小型爵士酒吧或live house", archetype: "urban_hunter" },
        { label: "夜市美食巡礼", archetype: "food_pilgrim" },
        { label: "主题展览 / 夜间沉浸式艺术", archetype: "fantasy_explorer" },
        { label: "安静的酒店，看书，叫客房服务", archetype: "cozy_drifter" },
      ],
    },
  },
];

const COPY = {
  en: {
    intro: {
      eyebrow: "Travel quiz",
      title: "What's your travel style?",
      subtitle: "3 quick questions. We'll match you to a travel archetype and pre-fill your itinerary brief.",
      cta: "Start the quiz",
      duration: "~30 seconds",
    },
    progress: (i: number, n: number) => `Question ${i} of ${n}`,
    back: "Back",
    result: {
      eyebrow: "Your travel style",
      vibesLabel: "Vibes",
      retake: "Retake quiz",
      generate: "Generate my itinerary",
    },
  },
  zh: {
    intro: {
      eyebrow: "旅行小测",
      title: "你的旅行风格是？",
      subtitle: "3个小问题。我们帮你匹配一个旅行人格，并预填到行程备注里。",
      cta: "开始测试",
      duration: "约30秒",
    },
    progress: (i: number, n: number) => `第 ${i} / ${n} 题`,
    back: "上一题",
    result: {
      eyebrow: "你的旅行风格",
      vibesLabel: "关键词",
      retake: "重新测试",
      generate: "生成我的行程",
    },
  },
} as const;

type Phase = "intro" | "questions" | "result";

export type QuizResult = {
  archetypeId: ArchetypeId;
  /** Plain-text block ready to be injected into the itinerary draft prompt. */
  notes: string;
  /** Display name in the active language. */
  name: string;
};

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
  const [scores, setScores] = useState<Record<ArchetypeId, number>>({
    sunset_wanderer: 0,
    urban_hunter: 0,
    cozy_drifter: 0,
    culture_collector: 0,
    food_pilgrim: 0,
    fantasy_explorer: 0,
  });
  const [history, setHistory] = useState<ArchetypeId[]>([]);

  // Reset every time the modal opens.
  useEffect(() => {
    if (open) {
      setPhase("intro");
      setQIndex(0);
      setScores({
        sunset_wanderer: 0,
        urban_hunter: 0,
        cozy_drifter: 0,
        culture_collector: 0,
        food_pilgrim: 0,
        fantasy_explorer: 0,
      });
      setHistory([]);
    }
  }, [open]);

  const winner = useMemo<ArchetypeId>(() => {
    let best: ArchetypeId = "sunset_wanderer";
    let max = -1;
    (Object.keys(scores) as ArchetypeId[]).forEach((k) => {
      if (scores[k] > max) {
        max = scores[k];
        best = k;
      }
    });
    return best;
  }, [scores]);

  const winnerArchetype = ARCHETYPES[winner];
  const winnerCopy = language === "zh" ? winnerArchetype.zh : winnerArchetype.en;

  const handleAnswer = (archetype: ArchetypeId) => {
    setScores((s) => ({ ...s, [archetype]: s[archetype] + 1 }));
    setHistory((h) => [...h, archetype]);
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
    const last = history[history.length - 1];
    if (last) {
      setScores((s) => ({ ...s, [last]: Math.max(0, s[last] - 1) }));
    }
    setHistory((h) => h.slice(0, -1));
    setQIndex((i) => i - 1);
  };

  const handleGenerate = () => {
    const notes = language === "zh" ? winnerArchetype.promptZH : winnerArchetype.promptEN;
    onComplete({ archetypeId: winner, notes, name: winnerCopy.name });
  };

  const currentQ = QUESTIONS[qIndex];
  const currentLocalized = currentQ ? (language === "zh" ? currentQ.zh : currentQ.en) : null;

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

        <div className="p-6 sm:p-8 min-h-[440px] flex flex-col">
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
                  }}
                  data-testid="quiz-start"
                >
                  <Sparkles className="w-4 h-4" />
                  {copy.intro.cta}
                </Button>
                <p className="text-xs text-muted-foreground">{copy.intro.duration}</p>
              </motion.div>
            )}

            {phase === "questions" && currentQ && currentLocalized && (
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
                  {currentLocalized.prompt}
                </h3>
                <div className="flex flex-col gap-2.5">
                  {currentLocalized.options.map((opt, i) => (
                    <motion.button
                      key={`${currentQ.id}-${i}`}
                      type="button"
                      onClick={() => handleAnswer(opt.archetype)}
                      className="w-full text-left px-4 py-3 rounded-xl border border-border bg-card hover:bg-accent hover:border-primary/50 transition-colors text-sm sm:text-base font-medium"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.98 }}
                      data-testid={`quiz-option-${qIndex}-${i}`}
                    >
                      {opt.label}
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
                  className={`relative rounded-2xl p-6 bg-gradient-to-br ${winnerArchetype.gradient} text-center overflow-hidden`}
                >
                  <motion.div
                    initial={{ scale: 0, rotate: -20 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ delay: 0.15, type: "spring", stiffness: 220, damping: 14 }}
                    className="text-6xl mb-3"
                  >
                    {winnerArchetype.emoji}
                  </motion.div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-foreground/70">
                    {copy.result.eyebrow}
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-serif font-bold text-foreground mt-1">
                    {winnerCopy.name}
                  </h2>
                  <p className="text-sm font-medium text-foreground/80 mt-1 italic">
                    "{winnerCopy.tagline}"
                  </p>
                </div>

                <p className="text-sm text-foreground/80 leading-relaxed px-1">
                  {winnerCopy.description}
                </p>

                <div className="px-1 space-y-1.5" role="group" aria-labelledby="quiz-vibes-label">
                  <p
                    id="quiz-vibes-label"
                    className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    {copy.result.vibesLabel}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {winnerCopy.vibes.map((v) => (
                      <span
                        key={v}
                        className="text-xs px-2.5 py-1 rounded-full bg-secondary text-secondary-foreground font-medium"
                      >
                        {v}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 mt-auto pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setPhase("intro");
                      setQIndex(0);
                      setScores({
                        sunset_wanderer: 0,
                        urban_hunter: 0,
                        cozy_drifter: 0,
                        culture_collector: 0,
                        food_pilgrim: 0,
                        fantasy_explorer: 0,
                      });
                      setHistory([]);
                    }}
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
