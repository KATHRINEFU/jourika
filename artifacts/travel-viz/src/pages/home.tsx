import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { SUPPORTED_LANGUAGES, type LanguageCode } from "@/lib/languages";
import {
  useGetStyles,
  getGetStylesQueryKey,
  useGenerateItineraryImage,
  useGetGenerationHistory,
  getGetGenerationHistoryQueryKey,
  useDeleteGeneration,
} from "@workspace/api-client-react";
import type {
  GenerateItineraryRequestImageSize,
  GenerateItineraryRequestLanguage,
} from "@workspace/api-client-react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Map, Download, History, Sparkles, Image as ImageIcon, Loader2, Compass, Languages, Image, Trash2, X, Maximize2 } from "lucide-react";
import { format } from "date-fns";
import { enUS, zhCN, es, fr, de, ja, ko, pt, it, ar, type Locale } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";

type Translation = {
  title: string;
  subtitle: string;
  itineraryLabel: string;
  styleLabel: string;
  sizeLabel: string;
  generateBtn: string;
  landscape: string;
  portrait: string;
  square: string;
  download: string;
  history: string;
  placeholder: string;
  loadingMessages: string[];
  successTitle: string;
  successDesc: string;
  errorTitle: string;
  errorDesc: string;
  itineraryMissingTitle: string;
  itineraryMissingDesc: string;
  styleMissingTitle: string;
  styleMissingDesc: string;
  emptyResult: string;
  emptyHistory: string;
  dateFormat: string;
};

const TRANSLATIONS: Record<LanguageCode, Translation> = {
  en: {
    title: "Wanderlust Maps",
    subtitle: "Turn your itinerary into a beautiful illustrated map",
    itineraryLabel: "Your Itinerary",
    styleLabel: "Choose a Style",
    sizeLabel: "Image Size",
    generateBtn: "Generate Map",
    landscape: "Landscape",
    portrait: "Portrait",
    square: "Square",
    download: "Download",
    history: "Past Journeys",
    placeholder: "Day 1: Arrive in Kyoto, check into the ryokan, explore Gion in the evening...\nDay 2: Fushimi Inari Shrine early morning, then Nishiki Market...",
    loadingMessages: ["Packing bags...", "Consulting maps...", "Drawing routes...", "Adding color...", "Finalizing details..."],
    successTitle: "Generation complete!",
    successDesc: "Your travel map is ready.",
    errorTitle: "Generation failed",
    errorDesc: "An unknown error occurred.",
    itineraryMissingTitle: "Itinerary missing",
    itineraryMissingDesc: "Please enter your travel plans before generating.",
    styleMissingTitle: "Style missing",
    styleMissingDesc: "Please select an illustration style.",
    emptyResult: "Your magical map will appear here. Enter an itinerary and click generate to begin!",
    emptyHistory: "No past journeys yet.",
    dateFormat: "MMM d, yyyy • h:mm a",
  },
  zh: {
    title: "旅行路线生成器",
    subtitle: "将您的行程转化为精美的插画地图",
    itineraryLabel: "您的行程",
    styleLabel: "选择风格",
    sizeLabel: "图片尺寸",
    generateBtn: "生成地图",
    landscape: "横向",
    portrait: "纵向",
    square: "正方形",
    download: "下载",
    history: "生成历史",
    placeholder: "第一天：抵达京都，入住日式旅馆，晚上探索祇园...\n第二天：清晨前往伏见稻荷大社，然后去锦市场...",
    loadingMessages: ["正在打包行李...", "查阅地图中...", "绘制路线...", "正在上色...", "完善细节..."],
    successTitle: "生成成功！",
    successDesc: "您的旅行路线图已准备就绪。",
    errorTitle: "生成失败",
    errorDesc: "发生了未知错误。",
    itineraryMissingTitle: "请输入行程",
    itineraryMissingDesc: "请在生成前输入您的旅行计划。",
    styleMissingTitle: "请选择样式",
    styleMissingDesc: "请选择一种插画风格。",
    emptyResult: "在此预览您的魔法路线图。输入行程并点击生成！",
    emptyHistory: "还没有生成过地图。",
    dateFormat: "yyyy年M月d日 HH:mm",
  },
  es: {
    title: "Mapas de Viaje",
    subtitle: "Convierte tu itinerario en un hermoso mapa ilustrado",
    itineraryLabel: "Tu Itinerario",
    styleLabel: "Elige un Estilo",
    sizeLabel: "Tamaño de Imagen",
    generateBtn: "Generar Mapa",
    landscape: "Horizontal",
    portrait: "Vertical",
    square: "Cuadrado",
    download: "Descargar",
    history: "Viajes Anteriores",
    placeholder: "Día 1: Llegada a Kioto, check-in en el ryokan, explorar Gion por la noche...\nDía 2: Santuario Fushimi Inari temprano, luego Mercado Nishiki...",
    loadingMessages: ["Empacando maletas...", "Consultando mapas...", "Dibujando rutas...", "Añadiendo color...", "Finalizando detalles..."],
    successTitle: "¡Generación completa!",
    successDesc: "Tu mapa de viaje está listo.",
    errorTitle: "Error de generación",
    errorDesc: "Ocurrió un error desconocido.",
    itineraryMissingTitle: "Falta itinerario",
    itineraryMissingDesc: "Por favor ingresa tus planes de viaje antes de generar.",
    styleMissingTitle: "Falta estilo",
    styleMissingDesc: "Por favor selecciona un estilo de ilustración.",
    emptyResult: "Tu mapa mágico aparecerá aquí. ¡Ingresa un itinerario y haz clic en generar!",
    emptyHistory: "Aún no hay viajes anteriores.",
    dateFormat: "d MMM yyyy • HH:mm",
  },
  fr: {
    title: "Cartes de Voyage",
    subtitle: "Transformez votre itinéraire en une belle carte illustrée",
    itineraryLabel: "Votre Itinéraire",
    styleLabel: "Choisir un Style",
    sizeLabel: "Taille de l'Image",
    generateBtn: "Générer la Carte",
    landscape: "Paysage",
    portrait: "Portrait",
    square: "Carré",
    download: "Télécharger",
    history: "Voyages Passés",
    placeholder: "Jour 1 : Arrivée à Kyoto, check-in au ryokan, explorer Gion le soir...\nJour 2 : Sanctuaire Fushimi Inari tôt le matin, puis marché Nishiki...",
    loadingMessages: ["Préparation des bagages...", "Consultation des cartes...", "Dessin des itinéraires...", "Ajout de couleur...", "Finalisation des détails..."],
    successTitle: "Génération terminée !",
    successDesc: "Votre carte de voyage est prête.",
    errorTitle: "Échec de la génération",
    errorDesc: "Une erreur inconnue s'est produite.",
    itineraryMissingTitle: "Itinéraire manquant",
    itineraryMissingDesc: "Veuillez saisir vos plans de voyage avant de générer.",
    styleMissingTitle: "Style manquant",
    styleMissingDesc: "Veuillez sélectionner un style d'illustration.",
    emptyResult: "Votre carte magique apparaîtra ici. Saisissez un itinéraire et cliquez sur générer !",
    emptyHistory: "Aucun voyage passé pour le moment.",
    dateFormat: "d MMM yyyy • HH:mm",
  },
  de: {
    title: "Reisekarten",
    subtitle: "Verwandeln Sie Ihre Reiseroute in eine schöne illustrierte Karte",
    itineraryLabel: "Ihre Reiseroute",
    styleLabel: "Stil wählen",
    sizeLabel: "Bildgröße",
    generateBtn: "Karte erstellen",
    landscape: "Querformat",
    portrait: "Hochformat",
    square: "Quadrat",
    download: "Herunterladen",
    history: "Vergangene Reisen",
    placeholder: "Tag 1: Ankunft in Kyoto, Check-in im Ryokan, abends Gion erkunden...\nTag 2: Fushimi-Inari-Schrein am frühen Morgen, dann Nishiki-Markt...",
    loadingMessages: ["Koffer packen...", "Karten konsultieren...", "Routen zeichnen...", "Farbe hinzufügen...", "Details fertigstellen..."],
    successTitle: "Erstellung abgeschlossen!",
    successDesc: "Ihre Reisekarte ist bereit.",
    errorTitle: "Erstellung fehlgeschlagen",
    errorDesc: "Ein unbekannter Fehler ist aufgetreten.",
    itineraryMissingTitle: "Reiseroute fehlt",
    itineraryMissingDesc: "Bitte geben Sie Ihre Reisepläne vor dem Erstellen ein.",
    styleMissingTitle: "Stil fehlt",
    styleMissingDesc: "Bitte wählen Sie einen Illustrationsstil.",
    emptyResult: "Ihre magische Karte erscheint hier. Geben Sie eine Reiseroute ein und klicken Sie auf erstellen!",
    emptyHistory: "Noch keine vergangenen Reisen.",
    dateFormat: "d. MMM yyyy • HH:mm",
  },
  ja: {
    title: "旅程マップ",
    subtitle: "旅程を美しいイラストマップに変えましょう",
    itineraryLabel: "旅程",
    styleLabel: "スタイルを選択",
    sizeLabel: "画像サイズ",
    generateBtn: "マップを生成",
    landscape: "横向き",
    portrait: "縦向き",
    square: "正方形",
    download: "ダウンロード",
    history: "過去の旅",
    placeholder: "1日目：京都に到着、旅館にチェックイン、夜は祇園を散策...\n2日目：早朝に伏見稲荷大社、その後錦市場...",
    loadingMessages: ["荷造り中...", "地図を確認中...", "ルートを描画中...", "色を追加中...", "詳細を仕上げ中..."],
    successTitle: "生成完了！",
    successDesc: "旅程マップの準備ができました。",
    errorTitle: "生成失敗",
    errorDesc: "不明なエラーが発生しました。",
    itineraryMissingTitle: "旅程が未入力",
    itineraryMissingDesc: "生成前に旅行計画を入力してください。",
    styleMissingTitle: "スタイル未選択",
    styleMissingDesc: "イラストスタイルを選択してください。",
    emptyResult: "魔法のマップがここに表示されます。旅程を入力して生成をクリックしてください！",
    emptyHistory: "まだ過去の旅はありません。",
    dateFormat: "yyyy年M月d日 HH:mm",
  },
  ko: {
    title: "여행 지도",
    subtitle: "여행 일정을 아름다운 일러스트 지도로 만들어 보세요",
    itineraryLabel: "여행 일정",
    styleLabel: "스타일 선택",
    sizeLabel: "이미지 크기",
    generateBtn: "지도 생성",
    landscape: "가로",
    portrait: "세로",
    square: "정사각형",
    download: "다운로드",
    history: "지난 여행",
    placeholder: "1일차: 교토 도착, 료칸 체크인, 저녁에 기온 탐방...\n2일차: 이른 아침 후시미 이나리 신사, 이후 니시키 시장...",
    loadingMessages: ["짐 싸는 중...", "지도 확인 중...", "경로 그리는 중...", "색상 추가 중...", "세부 사항 마무리 중..."],
    successTitle: "생성 완료!",
    successDesc: "여행 지도가 준비되었습니다.",
    errorTitle: "생성 실패",
    errorDesc: "알 수 없는 오류가 발생했습니다.",
    itineraryMissingTitle: "일정 누락",
    itineraryMissingDesc: "생성 전에 여행 계획을 입력해 주세요.",
    styleMissingTitle: "스타일 누락",
    styleMissingDesc: "일러스트 스타일을 선택해 주세요.",
    emptyResult: "마법의 지도가 여기에 나타납니다. 일정을 입력하고 생성을 클릭하세요!",
    emptyHistory: "아직 지난 여행이 없습니다.",
    dateFormat: "yyyy년 M월 d일 HH:mm",
  },
  pt: {
    title: "Mapas de Viagem",
    subtitle: "Transforme seu itinerário em um lindo mapa ilustrado",
    itineraryLabel: "Seu Itinerário",
    styleLabel: "Escolha um Estilo",
    sizeLabel: "Tamanho da Imagem",
    generateBtn: "Gerar Mapa",
    landscape: "Paisagem",
    portrait: "Retrato",
    square: "Quadrado",
    download: "Baixar",
    history: "Viagens Passadas",
    placeholder: "Dia 1: Chegada a Kyoto, check-in no ryokan, explorar Gion à noite...\nDia 2: Santuário Fushimi Inari de manhã cedo, depois Mercado Nishiki...",
    loadingMessages: ["Fazendo as malas...", "Consultando mapas...", "Desenhando rotas...", "Adicionando cor...", "Finalizando detalhes..."],
    successTitle: "Geração concluída!",
    successDesc: "Seu mapa de viagem está pronto.",
    errorTitle: "Falha na geração",
    errorDesc: "Ocorreu um erro desconhecido.",
    itineraryMissingTitle: "Itinerário ausente",
    itineraryMissingDesc: "Por favor, insira seus planos de viagem antes de gerar.",
    styleMissingTitle: "Estilo ausente",
    styleMissingDesc: "Por favor, selecione um estilo de ilustração.",
    emptyResult: "Seu mapa mágico aparecerá aqui. Insira um itinerário e clique em gerar!",
    emptyHistory: "Nenhuma viagem passada ainda.",
    dateFormat: "d MMM yyyy • HH:mm",
  },
  it: {
    title: "Mappe di Viaggio",
    subtitle: "Trasforma il tuo itinerario in una bella mappa illustrata",
    itineraryLabel: "Il tuo Itinerario",
    styleLabel: "Scegli uno Stile",
    sizeLabel: "Dimensione Immagine",
    generateBtn: "Genera Mappa",
    landscape: "Orizzontale",
    portrait: "Verticale",
    square: "Quadrato",
    download: "Scarica",
    history: "Viaggi Passati",
    placeholder: "Giorno 1: Arrivo a Kyoto, check-in al ryokan, esplorare Gion la sera...\nGiorno 2: Santuario Fushimi Inari al mattino presto, poi Mercato Nishiki...",
    loadingMessages: ["Preparazione dei bagagli...", "Consultazione delle mappe...", "Disegno dei percorsi...", "Aggiunta di colore...", "Finalizzazione dei dettagli..."],
    successTitle: "Generazione completata!",
    successDesc: "La tua mappa di viaggio è pronta.",
    errorTitle: "Generazione fallita",
    errorDesc: "Si è verificato un errore sconosciuto.",
    itineraryMissingTitle: "Itinerario mancante",
    itineraryMissingDesc: "Inserisci i tuoi piani di viaggio prima di generare.",
    styleMissingTitle: "Stile mancante",
    styleMissingDesc: "Seleziona uno stile di illustrazione.",
    emptyResult: "La tua mappa magica apparirà qui. Inserisci un itinerario e clicca genera!",
    emptyHistory: "Nessun viaggio passato ancora.",
    dateFormat: "d MMM yyyy • HH:mm",
  },
  ar: {
    title: "خرائط الرحلات",
    subtitle: "حوّل خط سيرك إلى خريطة مصورة جميلة",
    itineraryLabel: "خط سيرك",
    styleLabel: "اختر نمطاً",
    sizeLabel: "حجم الصورة",
    generateBtn: "إنشاء الخريطة",
    landscape: "أفقي",
    portrait: "عمودي",
    square: "مربع",
    download: "تنزيل",
    history: "الرحلات السابقة",
    placeholder: "اليوم 1: الوصول إلى كيوتو، تسجيل الدخول في الريوكان، استكشاف جيون مساءً...\nاليوم 2: ضريح فوشيمي إيناري في الصباح الباكر، ثم سوق نيشيكي...",
    loadingMessages: ["نحزم الأمتعة...", "نراجع الخرائط...", "نرسم المسارات...", "نضيف الألوان...", "ننهي التفاصيل..."],
    successTitle: "اكتمل الإنشاء!",
    successDesc: "خريطة رحلتك جاهزة.",
    errorTitle: "فشل الإنشاء",
    errorDesc: "حدث خطأ غير معروف.",
    itineraryMissingTitle: "خط السير مفقود",
    itineraryMissingDesc: "يرجى إدخال خطط السفر قبل الإنشاء.",
    styleMissingTitle: "النمط مفقود",
    styleMissingDesc: "يرجى اختيار نمط الرسم.",
    emptyResult: "ستظهر خريطتك السحرية هنا. أدخل خط السير وانقر على إنشاء!",
    emptyHistory: "لا توجد رحلات سابقة بعد.",
    dateFormat: "d MMM yyyy • HH:mm",
  },
};

type ActionLabels = {
  deleteJourney: string;
  deleteConfirm: string;
  deleteSuccessTitle: string;
  deleteSuccessDesc: string;
  closeLightbox: string;
  enlargeImage: string;
};

const ACTION_LABELS: Record<LanguageCode, ActionLabels> = {
  en: {
    deleteJourney: "Delete journey",
    deleteConfirm: "Delete this past journey? This cannot be undone.",
    deleteSuccessTitle: "Journey deleted",
    deleteSuccessDesc: "The map was removed from your history.",
    closeLightbox: "Close",
    enlargeImage: "Click to enlarge",
  },
  zh: {
    deleteJourney: "删除地图",
    deleteConfirm: "删除这段过往旅程？此操作无法撤销。",
    deleteSuccessTitle: "已删除",
    deleteSuccessDesc: "该地图已从历史记录中移除。",
    closeLightbox: "关闭",
    enlargeImage: "点击放大",
  },
  es: {
    deleteJourney: "Eliminar viaje",
    deleteConfirm: "¿Eliminar este viaje pasado? Esta acción no se puede deshacer.",
    deleteSuccessTitle: "Viaje eliminado",
    deleteSuccessDesc: "El mapa fue eliminado del historial.",
    closeLightbox: "Cerrar",
    enlargeImage: "Haz clic para ampliar",
  },
  fr: {
    deleteJourney: "Supprimer le voyage",
    deleteConfirm: "Supprimer ce voyage passé ? Cette action est irréversible.",
    deleteSuccessTitle: "Voyage supprimé",
    deleteSuccessDesc: "La carte a été retirée de votre historique.",
    closeLightbox: "Fermer",
    enlargeImage: "Cliquez pour agrandir",
  },
  de: {
    deleteJourney: "Reise löschen",
    deleteConfirm: "Diese vergangene Reise löschen? Dies kann nicht rückgängig gemacht werden.",
    deleteSuccessTitle: "Reise gelöscht",
    deleteSuccessDesc: "Die Karte wurde aus dem Verlauf entfernt.",
    closeLightbox: "Schließen",
    enlargeImage: "Zum Vergrößern klicken",
  },
  ja: {
    deleteJourney: "旅を削除",
    deleteConfirm: "この過去の旅を削除しますか？元に戻せません。",
    deleteSuccessTitle: "削除しました",
    deleteSuccessDesc: "地図を履歴から削除しました。",
    closeLightbox: "閉じる",
    enlargeImage: "クリックで拡大",
  },
  ko: {
    deleteJourney: "여행 삭제",
    deleteConfirm: "이 지난 여행을 삭제할까요? 되돌릴 수 없습니다.",
    deleteSuccessTitle: "삭제됨",
    deleteSuccessDesc: "지도가 기록에서 제거되었습니다.",
    closeLightbox: "닫기",
    enlargeImage: "클릭하여 확대",
  },
  pt: {
    deleteJourney: "Excluir viagem",
    deleteConfirm: "Excluir esta viagem passada? Isso não pode ser desfeito.",
    deleteSuccessTitle: "Viagem excluída",
    deleteSuccessDesc: "O mapa foi removido do histórico.",
    closeLightbox: "Fechar",
    enlargeImage: "Clique para ampliar",
  },
  it: {
    deleteJourney: "Elimina viaggio",
    deleteConfirm: "Eliminare questo viaggio passato? L'azione non è reversibile.",
    deleteSuccessTitle: "Viaggio eliminato",
    deleteSuccessDesc: "La mappa è stata rimossa dalla cronologia.",
    closeLightbox: "Chiudi",
    enlargeImage: "Clicca per ingrandire",
  },
  ar: {
    deleteJourney: "حذف الرحلة",
    deleteConfirm: "حذف هذه الرحلة السابقة؟ لا يمكن التراجع عن هذا الإجراء.",
    deleteSuccessTitle: "تم الحذف",
    deleteSuccessDesc: "تمت إزالة الخريطة من السجل.",
    closeLightbox: "إغلاق",
    enlargeImage: "اضغط للتكبير",
  },
};

const DATE_LOCALES: Record<LanguageCode, Locale> = {
  en: enUS,
  zh: zhCN,
  es,
  fr,
  de,
  ja,
  ko,
  pt,
  it,
  ar,
};

function getStyleTranslation(
  style: { id: string; translations: Record<string, { name: string; description: string }> },
  language: LanguageCode
) {
  return style.translations[language] ?? style.translations.en ?? { name: style.id, description: "" };
}

export default function Home() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { language, setLanguage } = useLanguage();
  const t = TRANSLATIONS[language];
  const a = ACTION_LABELS[language];

  const [itinerary, setItinerary] = useState("");
  const [selectedStyleId, setSelectedStyleId] = useState<string>("");
  const [imageSize, setImageSize] = useState<GenerateItineraryRequestImageSize>("1536x1024");

  const [currentResult, setCurrentResult] = useState<{ imageBase64: string; styleId?: string; styleName: string; title?: string | null; createdAt: string; id: string } | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ base64: string; alt: string } | null>(null);

  // Close the lightbox on Escape key.
  useEffect(() => {
    if (!lightboxImage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxImage(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxImage]);

  const deleteMutation = useDeleteGeneration({
    mutation: {
      onSuccess: (data) => {
        // Use functional state updates so we compare against the latest
        // currentResult (avoids a stale-closure mismatch if the user changed
        // selection while the request was in flight). Only close the lightbox
        // when the result it was showing is the one we just removed.
        let clearedCurrent = false;
        setCurrentResult(prev => {
          if (prev && prev.id === data.id) {
            clearedCurrent = true;
            return null;
          }
          return prev;
        });
        if (clearedCurrent) setLightboxImage(null);
        queryClient.invalidateQueries({ queryKey: getGetGenerationHistoryQueryKey() });
        toast({
          title: a.deleteSuccessTitle,
          description: a.deleteSuccessDesc,
        });
      },
      onError: (error) => {
        toast({
          variant: "destructive",
          title: t.errorTitle,
          description: error.message || t.errorDesc,
        });
      },
    },
  });

  const handleDeleteJourney = (id: string) => {
    if (!window.confirm(a.deleteConfirm)) return;
    deleteMutation.mutate({ id });
  };

  const { data: styles, isLoading: isLoadingStyles } = useGetStyles({
    query: { queryKey: getGetStylesQueryKey() }
  });

  const { data: history, isLoading: isLoadingHistory } = useGetGenerationHistory({
    query: { queryKey: getGetGenerationHistoryQueryKey() }
  });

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
            title: t.errorTitle,
            description: maybeError.message || t.errorDesc,
          });
          return;
        }

        queryClient.invalidateQueries({ queryKey: getGetGenerationHistoryQueryKey() });

        const matchedStyle = styles?.find(s => s.id === data.styleId);
        const styleName = matchedStyle ? getStyleTranslation(matchedStyle, language).name : data.styleId;

        setCurrentResult({
          id: data.id,
          imageBase64: data.imageBase64,
          styleId: data.styleId,
          styleName,
          title: data.title ?? null,
          createdAt: data.createdAt,
        });

        toast({
          title: t.successTitle,
          description: t.successDesc,
        });
      },
      onError: (error) => {
        toast({
          variant: "destructive",
          title: t.errorTitle,
          description: error.message || t.errorDesc,
        });
      }
    }
  });

  useEffect(() => {
    if (styles && styles.length > 0 && !selectedStyleId) {
      setSelectedStyleId(styles[0].id);
    }
  }, [styles, selectedStyleId]);

  const [loadingMsgIdx, setLoadingMsgIdx] = useState(0);
  useEffect(() => {
    if (generateMutation.isPending) {
      const interval = setInterval(() => {
        setLoadingMsgIdx((prev) => (prev + 1) % t.loadingMessages.length);
      }, 3000);
      return () => clearInterval(interval);
    } else {
      setLoadingMsgIdx(0);
    }
    return undefined;
  }, [generateMutation.isPending, t.loadingMessages.length]);

  const handleGenerate = () => {
    if (!itinerary.trim()) {
      toast({
        title: t.itineraryMissingTitle,
        description: t.itineraryMissingDesc,
      });
      return;
    }
    if (!selectedStyleId) {
      toast({
        title: t.styleMissingTitle,
        description: t.styleMissingDesc,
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

  const formatDate = (iso: string) => {
    const locale = DATE_LOCALES[language] ?? enUS;
    try {
      return format(new Date(iso), t.dateFormat, { locale });
    } catch {
      return format(new Date(iso), "MMM d, yyyy • h:mm a", { locale });
    }
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border/40">
        <div className="container max-w-5xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Compass className="w-6 h-6 text-primary" />
            <h1 className="text-xl font-serif font-bold text-foreground">{t.title}</h1>
          </div>
          <div className="flex items-center gap-2">
            <Languages className="w-4 h-4 text-muted-foreground" />
            <Select
              value={language}
              onValueChange={(val) => setLanguage(val as LanguageCode)}
            >
              <SelectTrigger
                className="h-9 w-[140px]"
                data-testid="select-language"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <SelectItem
                    key={lang.code}
                    value={lang.code}
                    data-testid={`language-option-${lang.code}`}
                  >
                    {lang.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </header>

      <main className="container max-w-5xl mx-auto px-4 mt-8 space-y-12">
        <section className="text-center space-y-4 max-w-2xl mx-auto">
          <h2 className="text-4xl md:text-5xl font-serif font-bold text-foreground">
            {t.title}
          </h2>
          <p className="text-lg text-muted-foreground font-medium">
            {t.subtitle}
          </p>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:items-stretch">
          <div className="lg:col-span-5 space-y-6">
            <Card className="border-border/60 shadow-sm">
              <CardContent className="p-6 space-y-6">

                <div className="space-y-3">
                  <label className="text-sm font-semibold flex items-center gap-2 text-foreground">
                    <Map className="w-4 h-4 text-primary" />
                    {t.itineraryLabel}
                  </label>
                  <Textarea
                    data-testid="textarea-itinerary"
                    placeholder={t.placeholder}
                    value={itinerary}
                    onChange={(e) => setItinerary(e.target.value)}
                    className="min-h-[200px] resize-y bg-white focus-visible:ring-primary/50"
                  />
                </div>

                <div className="space-y-3">
                  <label className="text-sm font-semibold flex items-center gap-2 text-foreground">
                    <Sparkles className="w-4 h-4 text-primary" />
                    {t.styleLabel}
                  </label>
                  {isLoadingStyles ? (
                    <div className="grid grid-cols-3 gap-2">
                      {[1,2,3,4,5,6,7,8,9].map(i => <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />)}
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {styles?.map((style) => {
                        const tr = getStyleTranslation(style, language);
                        return (
                          <button
                            key={style.id}
                            data-testid={`style-card-${style.id}`}
                            onClick={() => setSelectedStyleId(style.id)}
                            title={tr.name}
                            className={`relative text-center p-2 rounded-xl transition-all duration-200 border-2 ${
                              selectedStyleId === style.id
                                ? "border-primary bg-primary/5 shadow-sm"
                                : "border-transparent bg-muted hover:bg-muted/80"
                            }`}
                          >
                            <div className="text-2xl mb-1">{style.previewEmoji}</div>
                            <div className="font-semibold text-[11px] leading-tight line-clamp-2">{tr.name}</div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <label className="text-sm font-semibold flex items-center gap-2 text-foreground">
                    <Image className="w-4 h-4 text-primary" />
                    {t.sizeLabel}
                  </label>
                  <ToggleGroup
                    type="single"
                    value={imageSize}
                    onValueChange={(val) => val && setImageSize(val as GenerateItineraryRequestImageSize)}
                    className="justify-start"
                    data-testid="toggle-image-size"
                  >
                    <ToggleGroupItem value="1536x1024" aria-label="Landscape" className="px-4">
                      {t.landscape}
                    </ToggleGroupItem>
                    <ToggleGroupItem value="1024x1024" aria-label="Square" className="px-4">
                      {t.square}
                    </ToggleGroupItem>
                    <ToggleGroupItem value="1024x1536" aria-label="Portrait" className="px-4">
                      {t.portrait}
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
                      {t.loadingMessages[loadingMsgIdx]}
                    </div>
                  ) : (
                    t.generateBtn
                  )}
                </Button>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-7 lg:h-full">
            <div className="lg:sticky lg:top-24 lg:h-full">
              {currentResult ? (
                <div className="space-y-4 animate-in fade-in zoom-in duration-500 lg:h-full lg:flex lg:flex-col">
                  <button
                    type="button"
                    onClick={() => setLightboxImage({
                      base64: currentResult.imageBase64,
                      alt: currentResult.title
                        ? `${currentResult.styleName} · ${currentResult.title}`
                        : currentResult.styleName,
                    })}
                    aria-label={a.enlargeImage}
                    className="group relative block w-full lg:flex-1 lg:min-h-0 rounded-2xl overflow-hidden shadow-xl border border-border/50 bg-white p-2 cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                    data-testid="button-enlarge-result"
                  >
                    <img
                      src={`data:image/png;base64,${currentResult.imageBase64}`}
                      alt="Generated Travel Map"
                      data-testid="img-result"
                      className="w-full h-auto lg:h-full lg:object-contain object-cover rounded-xl"
                    />
                    <div className="absolute top-4 right-4 inline-flex items-center justify-center w-10 h-10 rounded-full bg-black/40 text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity backdrop-blur-sm pointer-events-none">
                      <Maximize2 className="w-4 h-4" />
                    </div>
                  </button>
                  <div className="flex items-center justify-between px-2">
                    <div className="space-y-1">
                      <div className="font-serif font-medium text-lg">{
                        (() => {
                          const matched = currentResult.styleId ? styles?.find(s => s.id === currentResult.styleId) : undefined;
                          const styleName = matched ? getStyleTranslation(matched, language).name : currentResult.styleName;
                          return currentResult.title ? `${styleName} · ${currentResult.title}` : styleName;
                        })()
                      }</div>
                      <div className="text-xs text-muted-foreground">
                        {formatDate(currentResult.createdAt)}
                      </div>
                    </div>
                    <a
                      href={`data:image/png;base64,${currentResult.imageBase64}`}
                      download={`journey-${currentResult.id}.png`}
                      data-testid="button-download"
                      className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2"
                    >
                      <Download className="w-4 h-4" />
                      {t.download}
                    </a>
                  </div>
                </div>
              ) : (
                <div className="aspect-[4/3] lg:aspect-auto lg:h-full rounded-2xl border-2 border-dashed border-border/60 bg-muted/30 flex flex-col items-center justify-center text-muted-foreground p-8 text-center space-y-4">
                  <ImageIcon className="w-16 h-16 opacity-20" />
                  <p className="font-serif max-w-sm">{t.emptyResult}</p>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="pt-12 border-t border-border/40">
          <div className="flex items-center gap-2 mb-8">
            <History className="w-5 h-5 text-primary" />
            <h3 className="text-2xl font-serif font-bold text-foreground">{t.history}</h3>
          </div>

          {isLoadingHistory ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {[1,2,3,4].map(i => <div key={i} className="aspect-square bg-muted animate-pulse rounded-xl" />)}
            </div>
          ) : history && history.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {history.map((record) => {
                const matchedStyle = styles?.find(s => s.id === record.styleId);
                const localizedName = matchedStyle
                  ? getStyleTranslation(matchedStyle, language).name
                  : record.styleName;
                const heading = record.title ? `${localizedName} · ${record.title}` : localizedName;
                const isDeleting = deleteMutation.isPending && deleteMutation.variables?.id === record.id;
                return (
                  <div
                    key={record.id}
                    className={`group relative space-y-3 transition-opacity ${isDeleting ? "opacity-50 pointer-events-none" : ""}`}
                    data-testid={`history-card-${record.id}`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentResult({
                          id: record.id,
                          imageBase64: record.imageBase64,
                          styleId: record.styleId,
                          styleName: localizedName,
                          title: record.title ?? null,
                          createdAt: record.createdAt
                        });
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="block w-full text-left cursor-pointer"
                    >
                      <div className="aspect-square rounded-xl overflow-hidden border border-border/50 bg-white p-1 shadow-sm transition-transform duration-300 group-hover:-translate-y-1 group-hover:shadow-md">
                        <img
                          src={`data:image/png;base64,${record.imageBase64}`}
                          alt={heading}
                          className="w-full h-full object-cover rounded-lg"
                        />
                      </div>
                      <div className="mt-3">
                        <div className="font-serif font-medium line-clamp-1">{heading}</div>
                        <div className="text-xs text-muted-foreground truncate">{record.itinerary}</div>
                        <div className="text-[10px] text-muted-foreground/70 mt-1">{formatDate(record.createdAt)}</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteJourney(record.id);
                      }}
                      disabled={isDeleting}
                      aria-label={a.deleteJourney}
                      title={a.deleteJourney}
                      data-testid={`button-delete-${record.id}`}
                      className="absolute top-2 right-2 z-10 inline-flex items-center justify-center w-8 h-8 rounded-full bg-gray-700/85 text-white shadow-md opacity-0 group-hover:opacity-100 focus:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 hover:bg-gray-800 transition-opacity disabled:opacity-50"
                    >
                      {isDeleting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground bg-muted/20 rounded-2xl border border-border/30">
              {t.emptyHistory}
            </div>
          )}
        </section>
      </main>

      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 sm:p-8 animate-in fade-in duration-150"
          onClick={() => setLightboxImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label={lightboxImage.alt}
          data-testid="lightbox-overlay"
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label={a.closeLightbox}
            className="absolute top-4 right-4 z-10 inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            data-testid="button-close-lightbox"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={`data:image/png;base64,${lightboxImage.base64}`}
            alt={lightboxImage.alt}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-full object-contain rounded-lg shadow-2xl cursor-default"
            data-testid="img-lightbox"
          />
        </div>
      )}
    </div>
  );
}
