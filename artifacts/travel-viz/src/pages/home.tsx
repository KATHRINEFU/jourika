import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import {
  useGetStyles,
  getGetStylesQueryKey,
  useGenerateItineraryImage,
  useGetGenerationHistory,
  getGetGenerationHistoryQueryKey,
} from "@workspace/api-client-react";
import {
  GenerateItineraryRequestImageSize,
  GenerateItineraryRequestLanguage,
} from "@workspace/api-client-react/src/generated/api.schemas";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Map, Download, History, Sparkles, Image as ImageIcon, Loader2, Compass, Globe, Languages, Image } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

const EN_PLACEHOLDER = "Day 1: Arrive in Kyoto, check into the ryokan, explore Gion in the evening...\nDay 2: Fushimi Inari Shrine early morning, then Nishiki Market...";
const ZH_PLACEHOLDER = "第一天：抵达京都，入住日式旅馆，晚上探索祇园...\n第二天：清晨前往伏见稻荷大社，然后去锦市场...";

const LOADING_MESSAGES = {
  en: ["Packing bags...", "Consulting maps...", "Drawing routes...", "Adding color...", "Finalizing details..."],
  zh: ["正在打包行李...", "查阅地图中...", "绘制路线...", "正在上色...", "完善细节..."]
};

export default function Home() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { language, setLanguage } = useLanguage();
  
  const [itinerary, setItinerary] = useState("");
  const [selectedStyleId, setSelectedStyleId] = useState<string>("");
  const [imageSize, setImageSize] = useState<GenerateItineraryRequestImageSize>("1536x1024");
  
  // Track the currently displayed generated image
  const [currentResult, setCurrentResult] = useState<{ imageBase64: string; styleName: string; createdAt: string; id: string } | null>(null);

  // Queries
  const { data: styles, isLoading: isLoadingStyles } = useGetStyles({
    query: { queryKey: getGetStylesQueryKey() }
  });

  const { data: history, isLoading: isLoadingHistory } = useGetGenerationHistory({
    query: { queryKey: getGetGenerationHistoryQueryKey() }
  });

  // Mutation
  const generateMutation = useGenerateItineraryImage({
    mutation: {
      onSuccess: (data) => {
        // Server may return an error envelope inside a 200 response when the
        // long-running generation fails after headers have been flushed for
        // proxy keepalive. Detect that case and route to the error toast.
        const maybeError = data as unknown as { error?: string; message?: string };
        if (maybeError && typeof maybeError.error === "string") {
          toast({
            variant: "destructive",
            title: language === 'zh' ? "生成失败" : "Generation failed",
            description: maybeError.message || (language === 'zh' ? "发生了未知错误。" : "An unknown error occurred."),
          });
          return;
        }

        // Refresh history
        queryClient.invalidateQueries({ queryKey: getGetGenerationHistoryQueryKey() });
        
        // Find style name
        const styleName = styles?.find(s => s.id === data.styleId)?.[language === 'zh' ? 'nameCn' : 'name'] || data.styleId;
        
        setCurrentResult({
          id: data.id,
          imageBase64: data.imageBase64,
          styleName,
          createdAt: data.createdAt,
        });
        
        toast({
          title: language === 'zh' ? "生成成功！" : "Generation complete!",
          description: language === 'zh' ? "您的旅行路线图已准备就绪。" : "Your travel map is ready.",
        });
      },
      onError: (error) => {
        toast({
          variant: "destructive",
          title: language === 'zh' ? "生成失败" : "Generation failed",
          description: error.message || (language === 'zh' ? "发生了未知错误。" : "An unknown error occurred."),
        });
      }
    }
  });

  // Automatically select first style if none selected
  useEffect(() => {
    if (styles && styles.length > 0 && !selectedStyleId) {
      setSelectedStyleId(styles[0].id);
    }
  }, [styles, selectedStyleId]);

  // Loading message rotation
  const [loadingMsgIdx, setLoadingMsgIdx] = useState(0);
  useEffect(() => {
    if (generateMutation.isPending) {
      const interval = setInterval(() => {
        setLoadingMsgIdx((prev) => (prev + 1) % LOADING_MESSAGES[language].length);
      }, 3000);
      return () => clearInterval(interval);
    } else {
      setLoadingMsgIdx(0);
    }
  }, [generateMutation.isPending, language]);

  const handleGenerate = () => {
    if (!itinerary.trim()) {
      toast({
        title: language === 'zh' ? "请输入行程" : "Itinerary missing",
        description: language === 'zh' ? "请在生成前输入您的旅行计划。" : "Please enter your travel plans before generating.",
      });
      return;
    }
    if (!selectedStyleId) {
      toast({
        title: language === 'zh' ? "请选择样式" : "Style missing",
        description: language === 'zh' ? "请选择一种插画风格。" : "Please select an illustration style.",
      });
      return;
    }

    generateMutation.mutate({
      data: {
        itinerary,
        styleId: selectedStyleId,
        language: language as GenerateItineraryRequestLanguage,
        imageSize,
      }
    });
  };

  const T = {
    title: language === 'zh' ? "旅行路线生成器" : "Wanderlust Maps",
    subtitle: language === 'zh' ? "将您的行程转化为精美的插画地图" : "Turn your itinerary into a beautiful illustrated map",
    itineraryLabel: language === 'zh' ? "您的行程" : "Your Itinerary",
    styleLabel: language === 'zh' ? "选择风格" : "Choose a Style",
    sizeLabel: language === 'zh' ? "图片尺寸" : "Image Size",
    generateBtn: language === 'zh' ? "生成地图" : "Generate Map",
    generating: language === 'zh' ? "生成中..." : "Generating...",
    landscape: language === 'zh' ? "横向" : "Landscape",
    portrait: language === 'zh' ? "纵向" : "Portrait",
    square: language === 'zh' ? "正方形" : "Square",
    download: language === 'zh' ? "下载" : "Download",
    history: language === 'zh' ? "生成历史" : "Past Journeys",
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border/40">
        <div className="container max-w-5xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Compass className="w-6 h-6 text-primary" />
            <h1 className="text-xl font-serif font-bold text-foreground">{T.title}</h1>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLanguage(language === 'zh' ? 'en' : 'zh')}
            data-testid="toggle-language"
            className="flex items-center gap-2"
          >
            <Languages className="w-4 h-4" />
            {language === 'zh' ? 'EN' : '中文'}
          </Button>
        </div>
      </header>

      <main className="container max-w-5xl mx-auto px-4 mt-8 space-y-12">
        {/* Hero */}
        <section className="text-center space-y-4 max-w-2xl mx-auto">
          <h2 className="text-4xl md:text-5xl font-serif font-bold text-foreground">
            {T.title}
          </h2>
          <p className="text-lg text-muted-foreground font-medium">
            {T.subtitle}
          </p>
        </section>

        {/* Generator Block */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Inputs */}
          <div className="lg:col-span-5 space-y-6">
            <Card className="border-border/60 shadow-sm">
              <CardContent className="p-6 space-y-6">
                
                {/* Itinerary Input */}
                <div className="space-y-3">
                  <label className="text-sm font-semibold flex items-center gap-2 text-foreground">
                    <Map className="w-4 h-4 text-primary" />
                    {T.itineraryLabel}
                  </label>
                  <Textarea
                    data-testid="textarea-itinerary"
                    placeholder={language === 'zh' ? ZH_PLACEHOLDER : EN_PLACEHOLDER}
                    value={itinerary}
                    onChange={(e) => setItinerary(e.target.value)}
                    className="min-h-[200px] resize-y bg-white focus-visible:ring-primary/50"
                  />
                </div>

                {/* Style Selection */}
                <div className="space-y-3">
                  <label className="text-sm font-semibold flex items-center gap-2 text-foreground">
                    <Sparkles className="w-4 h-4 text-primary" />
                    {T.styleLabel}
                  </label>
                  {isLoadingStyles ? (
                    <div className="grid grid-cols-2 gap-3">
                      {[1,2,3,4].map(i => <div key={i} className="h-24 bg-muted animate-pulse rounded-lg" />)}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      {styles?.map((style) => (
                        <button
                          key={style.id}
                          data-testid={`style-card-${style.id}`}
                          onClick={() => setSelectedStyleId(style.id)}
                          className={`relative text-left p-3 rounded-xl transition-all duration-200 border-2 ${
                            selectedStyleId === style.id
                              ? "border-primary bg-primary/5 shadow-sm"
                              : "border-transparent bg-muted hover:bg-muted/80"
                          }`}
                        >
                          <div className="text-2xl mb-1">{style.previewEmoji}</div>
                          <div className="font-semibold text-sm">
                            {language === 'zh' ? style.nameCn : style.name}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Size Selection */}
                <div className="space-y-3">
                  <label className="text-sm font-semibold flex items-center gap-2 text-foreground">
                    <Image className="w-4 h-4 text-primary" />
                    {T.sizeLabel}
                  </label>
                  <ToggleGroup 
                    type="single" 
                    value={imageSize} 
                    onValueChange={(val) => val && setImageSize(val as GenerateItineraryRequestImageSize)}
                    className="justify-start"
                    data-testid="toggle-image-size"
                  >
                    <ToggleGroupItem value="1536x1024" aria-label="Landscape" className="px-4">
                      {T.landscape}
                    </ToggleGroupItem>
                    <ToggleGroupItem value="1024x1024" aria-label="Square" className="px-4">
                      {T.square}
                    </ToggleGroupItem>
                    <ToggleGroupItem value="1024x1536" aria-label="Portrait" className="px-4">
                      {T.portrait}
                    </ToggleGroupItem>
                  </ToggleGroup>
                </div>

                <Button
                  size="lg"
                  className="w-full h-14 text-lg font-serif"
                  onClick={handleGenerate}
                  disabled={generateMutation.isPending || isLoadingStyles}
                  data-testid="button-generate"
                >
                  {generateMutation.isPending ? (
                    <div className="flex items-center gap-2">
                      <Loader2 className="w-5 h-5 animate-spin" />
                      {LOADING_MESSAGES[language][loadingMsgIdx]}
                    </div>
                  ) : (
                    T.generateBtn
                  )}
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Output */}
          <div className="lg:col-span-7">
            <div className="sticky top-24">
              {currentResult ? (
                <div className="space-y-4 animate-in fade-in zoom-in duration-500">
                  <div className="rounded-2xl overflow-hidden shadow-xl border border-border/50 bg-white p-2">
                    <img
                      src={`data:image/png;base64,${currentResult.imageBase64}`}
                      alt="Generated Travel Map"
                      data-testid="img-result"
                      className="w-full h-auto object-cover rounded-xl"
                    />
                  </div>
                  <div className="flex items-center justify-between px-2">
                    <div className="space-y-1">
                      <div className="font-serif font-medium text-lg">{currentResult.styleName}</div>
                      <div className="text-xs text-muted-foreground">
                        {format(new Date(currentResult.createdAt), "MMM d, yyyy • h:mm a")}
                      </div>
                    </div>
                    <a
                      href={`data:image/png;base64,${currentResult.imageBase64}`}
                      download={`journey-${currentResult.id}.png`}
                      data-testid="button-download"
                      className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2"
                    >
                      <Download className="w-4 h-4" />
                      {T.download}
                    </a>
                  </div>
                </div>
              ) : (
                <div className="aspect-[4/3] rounded-2xl border-2 border-dashed border-border/60 bg-muted/30 flex flex-col items-center justify-center text-muted-foreground p-8 text-center space-y-4">
                  <ImageIcon className="w-16 h-16 opacity-20" />
                  <p className="font-serif max-w-sm">
                    {language === 'zh' 
                      ? "在此预览您的魔法路线图。输入行程并点击生成！" 
                      : "Your magical map will appear here. Enter an itinerary and click generate to begin!"}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* History Gallery */}
        <section className="pt-12 border-t border-border/40">
          <div className="flex items-center gap-2 mb-8">
            <History className="w-5 h-5 text-primary" />
            <h3 className="text-2xl font-serif font-bold text-foreground">{T.history}</h3>
          </div>

          {isLoadingHistory ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {[1,2,3,4].map(i => <div key={i} className="aspect-square bg-muted animate-pulse rounded-xl" />)}
            </div>
          ) : history && history.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {history.map((record) => (
                <button
                  key={record.id}
                  onClick={() => {
                    setCurrentResult({
                      id: record.id,
                      imageBase64: record.imageBase64,
                      styleName: record.styleName,
                      createdAt: record.createdAt
                    });
                    // Scroll up to see it
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="group text-left space-y-3 cursor-pointer"
                >
                  <div className="aspect-square rounded-xl overflow-hidden border border-border/50 bg-white p-1 shadow-sm transition-transform duration-300 group-hover:-translate-y-1 group-hover:shadow-md">
                    <img
                      src={`data:image/png;base64,${record.imageBase64}`}
                      alt={record.styleName}
                      className="w-full h-full object-cover rounded-lg"
                    />
                  </div>
                  <div>
                    <div className="font-serif font-medium line-clamp-1">{record.styleName}</div>
                    <div className="text-xs text-muted-foreground truncate">{record.itinerary}</div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground bg-muted/20 rounded-2xl border border-border/30">
              {language === 'zh' ? "还没有生成过地图。" : "No past journeys yet."}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
