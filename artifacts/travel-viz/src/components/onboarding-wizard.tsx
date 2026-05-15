import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, MapPin, Calendar, Pencil, Sparkles, ChevronLeft, ChevronRight, Minus, Plus, AlertCircle, NotebookPen, Brain } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDraftItinerary, useValidateDestination, type DraftItineraryRequestLanguage } from "@workspace/api-client-react";
import type { LanguageCode } from "@/lib/languages";

const STEP_ICONS: Record<number, typeof MapPin> = {
  1: MapPin,
  2: Calendar,
  3: Pencil,
  4: Sparkles,
  5: Brain,
  6: NotebookPen,
};

const MBTI_TYPES = [
  "INTJ", "INTP", "ENTJ", "ENTP",
  "INFJ", "INFP", "ENFJ", "ENFP",
  "ISTJ", "ISFJ", "ESTJ", "ESFJ",
  "ISTP", "ISFP", "ESTP", "ESFP",
] as const;
type MbtiType = (typeof MBTI_TYPES)[number];

const MBTI_NONE = "__none__";

// Per-MBTI travel style — fed into the GPT draft prompt as a steering hint
// for pacing, activity selection, vibe, and venue picks. Kept in English
// since GPT handles cross-lingual instructions and the labels are short.
const MBTI_TRAVEL_STYLES: Record<MbtiType, string> = {
  INTJ: "Efficient, optimized traveler. Prefer logically clustered routes, architecturally significant places, museums, observatories, bookstores, and refined cafes. Avoid overly crowded tourist traps and excessive nightlife. Prioritize depth over quantity and smooth movement between locations.",
  INTP: "Curious, exploratory traveler. Prefer unusual museums, niche neighborhoods, indie cafes, science/design spots, retro arcades, and intellectually stimulating places. Allow occasional spontaneous detours and hidden gems over rigid schedules.",
  ENTJ: "High-efficiency power traveler. Prioritize iconic landmarks, skyline viewpoints, premium dining, ambitious full-day routing, and memorable “best-of-city” experiences. Days can be dense and energetic with minimal downtime.",
  ENTP: "Spontaneous novelty-seeker. Prefer eclectic neighborhoods, creative districts, pop-ups, bars, street markets, live music, and surprising local discoveries. Encourage variety and flexible pacing rather than overly optimized routing.",
  INFJ: "Reflective, meaningful traveler. Prefer scenic walks, quiet cafes, bookstores, temples, gardens, art museums, and emotionally atmospheric places. Keep pacing calm and avoid overly commercial or chaotic locations.",
  INFP: "Dreamy aesthetic traveler. Prefer photogenic streets, cozy cafes, indie bookstores, hidden alleys, artistic neighborhoods, nature spots, and whimsical local places. Prioritize emotional atmosphere over checklist tourism.",
  ENFJ: "Warm social curator. Prefer lively neighborhoods, beautiful cafes, cultural landmarks, social dining spots, group-friendly activities, and places with emotional/storytelling value. Balance iconic attractions with local charm.",
  ENFP: "Main-character traveler. Prefer colorful streets, vibrant markets, rooftop bars, festivals, beach walks, sunset spots, trendy cafes, and spontaneous discoveries. Optimize for excitement, variety, and memorable moments rather than strict efficiency.",
  ISTJ: "Structured, practical traveler. Prefer reliable landmarks, historical sites, classic local restaurants, organized sightseeing routes, and low-risk planning. Avoid overly chaotic pacing or excessive spontaneity.",
  ISFJ: "Comfort-oriented thoughtful traveler. Prefer cozy cafes, gardens, scenic neighborhoods, traditional markets, cultural museums, and relaxing routes with moderate pacing. Prioritize pleasant atmosphere and low-stress experiences.",
  ESTJ: "Organized achievement-focused traveler. Prioritize major attractions, efficient routing, reservation-worthy restaurants, structured schedules, and productive use of time. Minimize idle wandering and logistical inefficiency.",
  ESFJ: "Friendly social traveler. Prefer bustling shopping streets, cafes, famous local foods, scenic gathering spots, and lively but approachable attractions. Emphasize enjoyable shared experiences and balanced pacing.",
  ISTP: "Hands-on independent traveler. Prefer scenic drives, viewpoints, hiking trails, street food, local workshops, hidden spots, and flexible low-friction itineraries. Avoid overly rigid schedules and overly crowded attractions.",
  ISFP: "Aesthetic sensory traveler. Prefer beautiful cafes, waterfronts, boutique streets, art spaces, nature, sunset locations, and visually atmospheric neighborhoods. Prioritize mood, beauty, and immersive experiences.",
  ESTP: "High-energy action traveler. Prefer nightlife districts, beach clubs, rooftop bars, sports activities, busy markets, fast-paced city centers, and adrenaline-oriented experiences. Keep schedules dynamic and socially active.",
  ESFP: "Fun-first entertainer traveler. Prefer iconic photo spots, trendy cafes, vibrant nightlife, beaches, festivals, shopping streets, and highly social experiences. Days should feel cinematic, energetic, and memorable.",
};

export type WizardLabels = {
  title: string;
  subtitle: string;
  step: (n: number, total: number) => string;
  destLabel: string;
  destPlaceholder: string;
  destHint: string;
  daysLabel: string;
  daysHint: string;
  dayUnit: string;
  itineraryLabel: string;
  itineraryHint: string;
  itineraryPlaceholder: string;
  itinerarySkip: string;
  mustGoLabel: string;
  mustGoHint: string;
  mustGoPlaceholder: string;
  mbtiLabel: string;
  mbtiHint: string;
  mbtiPlaceholder: string;
  mbtiSkip: string;
  notesLabel: string;
  notesHint: string;
  notesPlaceholder: string;
  back: string;
  next: string;
  skip: string;
  finish: string;
  drafting: string;
  errorTitle: string;
  errorDesc: string;
  destInvalid: string;
  destChecking: string;
};

const DEFAULT_LABELS: Record<"en" | "zh", WizardLabels> = {
  en: {
    title: "Let's plan your journey",
    subtitle: "Answer a few quick questions and we'll set you up.",
    step: (n, total) => `Step ${n} of ${total}`,
    destLabel: "Where are you going?",
    destPlaceholder: "e.g. Tokyo, Iceland, Italian coast…",
    destHint: "A city, region, or country works.",
    daysLabel: "How many days?",
    daysHint: "Pick a length — you can edit later.",
    dayUnit: "days",
    itineraryLabel: "Got an itinerary already?",
    itineraryHint: "Paste it below — or leave blank and we'll draft one for you.",
    itineraryPlaceholder: "Day 1: Land at Haneda, dinner in Shibuya…\nDay 2: Senso-ji at sunrise, then teamLab Planets…",
    itinerarySkip: "Leave blank → we'll draft it",
    mustGoLabel: "Any must-go places?",
    mustGoHint: "Optional — comma-separated. We'll weave them into the draft.",
    mustGoPlaceholder: "e.g. Mt. Fuji day trip, Tsukiji breakfast, teamLab",
    mbtiLabel: "What's your MBTI?",
    mbtiHint: "Optional — helps us tailor the pace and style of the trip.",
    mbtiPlaceholder: "Pick your type",
    mbtiSkip: "Prefer not to say",
    notesLabel: "Travel notes / special requests",
    notesHint: "Optional — but really shapes the trip. Tell us about who's going, the vibe, pacing, food, accessibility, anything.",
    notesPlaceholder: "e.g. Traveling with 2 kids\nPrefer cozy cafes and slow mornings\nLove anime and shopping\nNeed elderly-friendly transportation\nAvoid packed schedules — hidden gems > tourist traps",
    back: "Back",
    next: "Next",
    skip: "Skip",
    finish: "Draft my itinerary",
    drafting: "Drafting your itinerary…",
    errorTitle: "Couldn't draft itinerary",
    errorDesc: "Please try again or write one yourself.",
    destInvalid: "We couldn't find that place. Try a city, region, or country name.",
    destChecking: "Checking destination…",
  },
  zh: {
    title: "开始规划你的旅程",
    subtitle: "回答几个简短的问题，剩下交给我们。",
    step: (n, total) => `第 ${n} 步 / 共 ${total} 步`,
    destLabel: "你要去哪里？",
    destPlaceholder: "例如 东京、冰岛、意大利海岸…",
    destHint: "城市、地区或国家都可以。",
    daysLabel: "玩几天？",
    daysHint: "选一个天数 — 之后还能调整。",
    dayUnit: "天",
    itineraryLabel: "已经有行程了吗？",
    itineraryHint: "粘贴在下面 — 或者留空，我们帮你起草。",
    itineraryPlaceholder: "第1天：抵达羽田，晚上去涩谷吃饭…\n第2天：清晨参拜浅草寺，然后去teamLab Planets…",
    itinerarySkip: "留空 → 我们来起草",
    mustGoLabel: "有必去的地方吗？",
    mustGoHint: "可选 — 用逗号分隔。我们会把它们融入行程。",
    mustGoPlaceholder: "例如 富士山一日游、筑地早餐、teamLab",
    mbtiLabel: "你的 MBTI 是？",
    mbtiHint: "可选 — 帮我们更贴合你的节奏和风格。",
    mbtiPlaceholder: "选择你的类型",
    mbtiSkip: "不想说",
    notesLabel: "旅行备注 / 特别需求",
    notesHint: "可选 — 但很影响行程。说说同行人、节奏、口味、无障碍需求、风格偏好，越具体越好。",
    notesPlaceholder: "例如 带2个小朋友\n喜欢慢节奏，多去小众咖啡馆\n动漫迷，想逛街购物\n长辈同行，需要无障碍交通\n避开人挤人的景点 — 想去本地小众地方",
    back: "上一步",
    next: "下一步",
    skip: "跳过",
    finish: "帮我起草",
    drafting: "正在起草行程…",
    errorTitle: "起草失败",
    errorDesc: "请重试，或自己手写一份。",
    destInvalid: "找不到这个地方，试试城市、地区或国家的名字。",
    destChecking: "正在校验目的地…",
  },
};

function pickLabels(language: LanguageCode): WizardLabels {
  return language === "zh" ? DEFAULT_LABELS.zh : DEFAULT_LABELS.en;
}

export type OnboardingResult = {
  destination: string;
  days: number;
  itinerary: string;
};

export function OnboardingWizard({
  open,
  language,
  onClose,
  onComplete,
  onError,
  initialNotes,
}: {
  open: boolean;
  language: LanguageCode;
  onClose: () => void;
  onComplete: (result: OnboardingResult) => void;
  onError: (title: string, description: string) => void;
  /**
   * Pre-fill the "Travel notes" textarea on open. Used by the Travel
   * Quiz so the resulting personality flows into the draft prompt.
   */
  initialNotes?: string;
}) {
  const labels = useMemo(() => pickLabels(language), [language]);

  const [step, setStep] = useState(1);
  const [destination, setDestination] = useState("");
  const [days, setDays] = useState<number>(3);
  const [itinerary, setItinerary] = useState("");
  const [mustGo, setMustGo] = useState("");
  const [mbti, setMbti] = useState<MbtiType | "">("");
  const [notes, setNotes] = useState("");
  const [destError, setDestError] = useState<string | null>(null);

  // Reset state every time the wizard opens so re-launching from the
  // header button starts fresh.
  useEffect(() => {
    if (open) {
      setStep(1);
      setDestination("");
      setDays(3);
      setItinerary("");
      setMustGo("");
      setMbti("");
      setNotes(initialNotes ?? "");
      setDestError(null);
    }
  }, [open, initialNotes]);

  // Clear stale validation error as soon as the user edits the destination.
  useEffect(() => {
    if (destError) setDestError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destination]);

  // Skip the must-go + MBTI + notes steps entirely if the user already
  // pasted an itinerary (those fields only feed the auto-draft prompt).
  const totalSteps = itinerary.trim() ? 3 : 6;

  const validateMutation = useValidateDestination({
    mutation: {
      onError: () => {
        // Geocoder outage — fail open and let the user proceed (the server
        // already returns valid=true in that case, but if the request itself
        // throws we mirror that behavior here).
        setStep((s) => Math.min(totalSteps, s + 1));
      },
    },
  });

  const draftMutation = useDraftItinerary({
    mutation: {
      // Use the snapshot from the request `variables` instead of live state so
      // post-submit edits to destination/days don't desync from the itinerary
      // we actually drafted.
      onSuccess: (data, variables) => {
        const sent = variables.data;
        onComplete({
          destination: sent.destination,
          days: sent.days,
          itinerary: data.itinerary,
        });
        onClose();
      },
      onError: (err) => {
        onError(labels.errorTitle, err?.message || labels.errorDesc);
      },
    },
  });

  const canAdvance = (() => {
    if (step === 1) return destination.trim().length > 0;
    if (step === 2) return days >= 1 && days <= 30;
    return true; // steps 3 + 4 + 5 + 6 are always advanceable
  })();

  const finish = () => {
    const trimmed = itinerary.trim();
    if (trimmed) {
      onComplete({ destination: destination.trim(), days, itinerary: trimmed });
      onClose();
      return;
    }
    // Fold MBTI + its travel-style description into the notes field so the
    // draft prompt picks it up without an API/schema change. The style
    // string strongly shapes pacing, venue selection, and vibe.
    const mbtiLine = mbti
      ? language === "zh"
        ? `MBTI 旅行风格 (${mbti})：${MBTI_TRAVEL_STYLES[mbti]}`
        : `MBTI travel style (${mbti}): ${MBTI_TRAVEL_STYLES[mbti]}`
      : "";
    const trimmedNotes = notes.trim();
    const combinedNotes = [mbtiLine, trimmedNotes]
      .filter(Boolean)
      .join("\n")
      .trim();
    draftMutation.mutate({
      data: {
        destination: destination.trim(),
        days,
        mustGoPlaces: mustGo.trim() || undefined,
        notes: combinedNotes || undefined,
        language: language as DraftItineraryRequestLanguage,
      },
    });
  };

  const handleNext = () => {
    if (step >= totalSteps) {
      finish();
      return;
    }
    // On the destination step, hit the geocoder before advancing. Fail-open
    // is handled by the mutation's onError above.
    if (step === 1) {
      const dest = destination.trim();
      if (!dest) return;
      validateMutation.mutate(
        { data: { destination: dest } },
        {
          onSuccess: (result) => {
            if (result.valid === false) {
              setDestError(labels.destInvalid);
              return;
            }
            setDestError(null);
            setStep((s) => Math.min(totalSteps, s + 1));
          },
        }
      );
      return;
    }
    setStep((s) => Math.min(totalSteps, s + 1));
  };

  const handleBack = () => {
    setStep((s) => Math.max(1, s - 1));
  };

  const isPending = draftMutation.isPending || validateMutation.isPending;
  const progress = (step / totalSteps) * 100;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o && !isPending) onClose();
      }}
    >
      <DialogContent
        className="sm:max-w-xl p-0 overflow-hidden gap-0"
        data-testid="onboarding-wizard"
        onInteractOutside={(e) => isPending && e.preventDefault()}
        onEscapeKeyDown={(e) => isPending && e.preventDefault()}
      >
        <DialogTitle className="sr-only">{labels.title}</DialogTitle>
        <DialogDescription className="sr-only">{labels.subtitle}</DialogDescription>
        <div className="h-1.5 w-full bg-muted">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${progress}%` }}
            data-testid="wizard-progress"
          />
        </div>

        <div className="p-8 space-y-7">
          <div className="flex items-start gap-5">
            <div className="hidden sm:flex shrink-0 w-24 h-24 items-center justify-center rounded-2xl bg-primary/5">
              {(() => {
                const Icon = STEP_ICONS[step] ?? MapPin;
                return <Icon className="w-10 h-10 text-primary" aria-hidden="true" />;
              })()}
            </div>
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="text-xs font-medium text-muted-foreground tracking-wide uppercase">
                {labels.step(step, totalSteps)}
              </div>
              <h2 className="text-3xl font-serif font-bold">{labels.title}</h2>
              <p className="text-sm text-muted-foreground">{labels.subtitle}</p>
            </div>
          </div>

          <div className="min-h-[220px]">
          {step === 1 && (
            <div className="space-y-3" data-testid="wizard-step-destination">
              <label className="text-base font-semibold flex items-center gap-2">
                <MapPin className="w-5 h-5 text-primary" />
                {labels.destLabel}
              </label>
              <Input
                autoFocus
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder={labels.destPlaceholder}
                disabled={isPending}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && canAdvance) {
                    e.preventDefault();
                    handleNext();
                  }
                }}
                className="h-12 text-lg max-w-sm"
                data-testid="wizard-input-destination"
              />
              {destError ? (
                <p
                  className="text-xs text-destructive flex items-center gap-1.5"
                  data-testid="wizard-dest-error"
                >
                  <AlertCircle className="w-3.5 h-3.5" />
                  {destError}
                </p>
              ) : validateMutation.isPending ? (
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {labels.destChecking}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">{labels.destHint}</p>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3" data-testid="wizard-step-days">
              <label className="text-base font-semibold flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary" />
                {labels.daysLabel}
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setDays((d) => Math.max(1, d - 1))}
                  disabled={isPending || days <= 1}
                  aria-label="Decrease days"
                  className="inline-flex items-center justify-center w-12 h-12 rounded-lg border border-input bg-background hover:bg-muted disabled:opacity-40 disabled:pointer-events-none transition-colors"
                  data-testid="wizard-days-decrement"
                >
                  <Minus className="w-5 h-5" />
                </button>
                <Input
                  type="number"
                  min={1}
                  max={30}
                  value={days}
                  disabled={isPending}
                  onChange={(e) => {
                    const n = parseInt(e.target.value, 10);
                    if (!Number.isNaN(n)) setDays(Math.min(30, Math.max(1, n)));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && canAdvance) {
                      e.preventDefault();
                      handleNext();
                    }
                  }}
                  className="w-24 h-12 text-center text-2xl font-semibold [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  data-testid="wizard-input-days"
                />
                <button
                  type="button"
                  onClick={() => setDays((d) => Math.min(30, d + 1))}
                  disabled={isPending || days >= 30}
                  aria-label="Increase days"
                  className="inline-flex items-center justify-center w-12 h-12 rounded-lg border border-input bg-background hover:bg-muted disabled:opacity-40 disabled:pointer-events-none transition-colors"
                  data-testid="wizard-days-increment"
                >
                  <Plus className="w-5 h-5" />
                </button>
                <span className="text-base text-muted-foreground ml-1">{labels.dayUnit}</span>
              </div>
              <p className="text-xs text-muted-foreground">{labels.daysHint}</p>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3" data-testid="wizard-step-itinerary">
              <label className="text-sm font-semibold flex items-center gap-2">
                <Pencil className="w-4 h-4 text-primary" />
                {labels.itineraryLabel}
              </label>
              <Textarea
                value={itinerary}
                onChange={(e) => setItinerary(e.target.value)}
                placeholder={labels.itineraryPlaceholder}
                disabled={isPending}
                className="min-h-[140px] resize-y"
                data-testid="wizard-input-itinerary"
              />
              <p className="text-xs text-muted-foreground">
                {labels.itineraryHint}{" "}
                {!itinerary.trim() && (
                  <span className="text-primary font-medium">{labels.itinerarySkip}</span>
                )}
              </p>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3" data-testid="wizard-step-mustgo">
              <label className="text-sm font-semibold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" />
                {labels.mustGoLabel}
              </label>
              <Textarea
                autoFocus
                value={mustGo}
                onChange={(e) => setMustGo(e.target.value)}
                placeholder={labels.mustGoPlaceholder}
                disabled={isPending}
                className="min-h-[140px] resize-y"
                data-testid="wizard-input-mustgo"
              />
              <p className="text-xs text-muted-foreground">{labels.mustGoHint}</p>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-3" data-testid="wizard-step-mbti">
              <label className="text-sm font-semibold flex items-center gap-2">
                <Brain className="w-4 h-4 text-primary" />
                {labels.mbtiLabel}
              </label>
              <Select
                value={mbti === "" ? MBTI_NONE : mbti}
                onValueChange={(v) =>
                  setMbti(v === MBTI_NONE ? "" : (v as MbtiType))
                }
                disabled={isPending}
              >
                <SelectTrigger
                  className="h-12 max-w-xs"
                  data-testid="wizard-input-mbti"
                >
                  <SelectValue placeholder={labels.mbtiPlaceholder} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={MBTI_NONE}>{labels.mbtiSkip}</SelectItem>
                  {MBTI_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{labels.mbtiHint}</p>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-3" data-testid="wizard-step-notes">
              <label className="text-sm font-semibold flex items-center gap-2">
                <NotebookPen className="w-4 h-4 text-primary" />
                {labels.notesLabel}
              </label>
              <Textarea
                autoFocus
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={labels.notesPlaceholder}
                disabled={isPending}
                className="min-h-[160px] resize-y"
                data-testid="wizard-input-notes"
              />
              <p className="text-xs text-muted-foreground">{labels.notesHint}</p>
            </div>
          )}
          </div>

          <div className="flex items-center justify-between pt-2">
            <Button
              variant="ghost"
              onClick={handleBack}
              disabled={step === 1 || isPending}
              data-testid="wizard-back"
            >
              <ChevronLeft className="w-4 h-4 mr-1" />
              {labels.back}
            </Button>
            <Button
              onClick={handleNext}
              disabled={!canAdvance || isPending}
              data-testid="wizard-next"
              className="min-w-[140px]"
            >
              {isPending ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {labels.drafting}
                </span>
              ) : step >= totalSteps ? (
                labels.finish
              ) : (
                <span className="flex items-center gap-1">
                  {labels.next}
                  <ChevronRight className="w-4 h-4" />
                </span>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
