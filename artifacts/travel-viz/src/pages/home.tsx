import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/hooks/use-language";
import { SUPPORTED_LANGUAGES, type LanguageCode } from "@/lib/languages";
import {
  useGetStyles,
  getGetStylesQueryKey,
  useGenerateItineraryImage,
  generateItineraryImage,
  useGetGenerationHistory,
  getGetGenerationHistoryQueryKey,
  useDeleteGeneration,
  useUpdateGeneration,
} from "@workspace/api-client-react";
import { ShareMenu, ActionsMenu, InlineTitle, type JourneyActionLabels } from "@/components/journey-actions";
import { RevealScreen, type RevealLabels } from "@/components/reveal-screen";
import { OnboardingWizard } from "@/components/onboarding-wizard";
import { readItineraryDraft, saveItineraryDraft } from "@/lib/itinerary-draft";
import { StyleOptions } from "@/components/style-options";
import { TravelQuiz, type QuizResult } from "@/components/travel-quiz";

// Feature flag — temporarily hidden while we decide whether the quiz adds
// or removes clarity from the first-run flow. Flip on by setting
// VITE_ENABLE_TRAVEL_QUIZ=true in the env (or in artifacts/travel-viz/.env).
const TRAVEL_QUIZ_ENABLED =
  import.meta.env.VITE_ENABLE_TRAVEL_QUIZ === "true";
import { FeedbackDialog } from "@/components/feedback-dialog";
import { NotifyCard, type NotifyCardLabels } from "@/components/notify-card";
import type {
  GenerateItineraryRequestImageSize,
  GenerateItineraryRequestLanguage,
} from "@workspace/api-client-react";
import { Link, useSearch } from "wouter";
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
import { Map, Download, History, Sparkles, Image as ImageIcon, Loader2, Compass, Languages, Image, X, Maximize2, Wand2, MessageSquare, Square } from "lucide-react";
import jourikaLogo from "@assets/jourika-wordmark-primary.png";
import { format } from "date-fns";
import { enUS, zhCN, es, fr, de, ja, ko, pt, it, ar, type Locale } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { downloadDataUrl } from "@/lib/image-variants";

const stylePreviewModules = import.meta.glob("@/assets/style-previews/*.{webp,png,jpg,jpeg}", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;
const STYLE_PREVIEW_URLS: Record<string, string> = Object.fromEntries(
  Object.entries(stylePreviewModules).map(([path, url]) => {
    const id = path.split("/").pop()!.replace(/\.(webp|png|jpe?g)$/i, "");
    return [id, url];
  })
);

type Translation = {
  title: string;
  subtitle: string;
  itineraryLabel: string;
  clearItinerary: string;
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

// Retire these from the picker without losing labels or support for saved maps.
const RETIRED_DEFAULT_STYLE_IDS = new Set([
  "metro-transit",
  "minimal-navigation",
  "polaroid-scrapbook",
  "cinematic-poster",
]);

const TRANSLATIONS: Record<LanguageCode, Translation> = {
  en: {
    title: "Jourika",
    subtitle: "Your trips, reimagined as art.",
    itineraryLabel: "Your Itinerary",
    clearItinerary: "Clear itinerary",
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
    title: "Jourika",
    subtitle: "你的旅程，化作艺术。",
    itineraryLabel: "您的行程",
    clearItinerary: "清空行程",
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
    subtitle: "Tus viajes, reimaginados como arte.",
    itineraryLabel: "Tu Itinerario",
    clearItinerary: "Borrar itinerario",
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
    subtitle: "Vos voyages, réimaginés en œuvres d'art.",
    itineraryLabel: "Votre Itinéraire",
    clearItinerary: "Effacer l'itinéraire",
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
    subtitle: "Deine Reisen, neu gedacht als Kunst.",
    itineraryLabel: "Ihre Reiseroute",
    clearItinerary: "Reiseroute löschen",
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
    subtitle: "あなたの旅を、アートに。",
    itineraryLabel: "旅程",
    clearItinerary: "旅程をクリア",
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
    subtitle: "당신의 여행을, 예술로.",
    itineraryLabel: "여행 일정",
    clearItinerary: "일정 지우기",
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
    subtitle: "Suas viagens, reimaginadas como arte.",
    itineraryLabel: "Seu Itinerário",
    clearItinerary: "Limpar itinerário",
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
    subtitle: "I tuoi viaggi, reimmaginati come arte.",
    itineraryLabel: "Il tuo Itinerario",
    clearItinerary: "Cancella itinerario",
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
    subtitle: "رحلاتك، تتجدّد لتصبح فنًا.",
    itineraryLabel: "خط سيرك",
    clearItinerary: "مسح خط السير",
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

const NOTIFY_LABELS: Record<LanguageCode, NotifyCardLabels> = {
  en: {
    title: "This may take 1–3 minutes…",
    subtitle: "Want us to send it when it's ready?",
    emailPlaceholder: "you@example.com",
    notifyMe: "Notify me",
    submitting: "Saving…",
    continueWaiting: "Continue waiting",
    successTitle: "We've got your email",
    successDesc: "We'll let you know the moment your map is ready.",
    errorTitle: "Couldn't save email",
    errorDesc: "Please try again in a moment.",
    invalidEmail: "Please enter a valid email address.",
    dismiss: "Dismiss",
  },
  zh: {
    title: "大约需要 1–3 分钟…",
    subtitle: "想让我们做好后用邮件提醒你吗？",
    emailPlaceholder: "you@example.com",
    notifyMe: "提醒我",
    submitting: "保存中…",
    continueWaiting: "继续等待",
    successTitle: "已收到你的邮箱",
    successDesc: "地图生成好后我们会立刻提醒你。",
    errorTitle: "保存失败",
    errorDesc: "请稍后再试。",
    invalidEmail: "请输入有效的邮箱地址。",
    dismiss: "关闭",
  },
  es: {
    title: "Esto puede tardar entre 1 y 3 minutos…",
    subtitle: "¿Quieres que te avisemos cuando esté listo?",
    emailPlaceholder: "tu@ejemplo.com",
    notifyMe: "Avísame",
    submitting: "Guardando…",
    continueWaiting: "Seguir esperando",
    successTitle: "Tenemos tu correo",
    successDesc: "Te avisaremos en cuanto tu mapa esté listo.",
    errorTitle: "No se pudo guardar el correo",
    errorDesc: "Inténtalo de nuevo en un momento.",
    invalidEmail: "Por favor introduce un correo válido.",
    dismiss: "Cerrar",
  },
  fr: {
    title: "Cela peut prendre 1 à 3 minutes…",
    subtitle: "Voulez-vous qu'on vous prévienne quand c'est prêt ?",
    emailPlaceholder: "vous@exemple.com",
    notifyMe: "Me prévenir",
    submitting: "Enregistrement…",
    continueWaiting: "Continuer à patienter",
    successTitle: "Nous avons votre e-mail",
    successDesc: "Nous vous préviendrons dès que votre carte sera prête.",
    errorTitle: "Échec de l'enregistrement",
    errorDesc: "Veuillez réessayer dans un instant.",
    invalidEmail: "Veuillez saisir une adresse e-mail valide.",
    dismiss: "Fermer",
  },
  de: {
    title: "Das kann 1 bis 3 Minuten dauern…",
    subtitle: "Sollen wir Ihnen Bescheid geben, wenn es fertig ist?",
    emailPlaceholder: "sie@beispiel.de",
    notifyMe: "Benachrichtigen",
    submitting: "Speichern…",
    continueWaiting: "Weiter warten",
    successTitle: "Wir haben Ihre E-Mail",
    successDesc: "Wir melden uns, sobald Ihre Karte fertig ist.",
    errorTitle: "E-Mail konnte nicht gespeichert werden",
    errorDesc: "Bitte versuchen Sie es gleich erneut.",
    invalidEmail: "Bitte geben Sie eine gültige E-Mail-Adresse ein.",
    dismiss: "Schließen",
  },
  ja: {
    title: "1〜3分ほどかかります…",
    subtitle: "完成したらメールでお知らせしましょうか？",
    emailPlaceholder: "you@example.com",
    notifyMe: "知らせてもらう",
    submitting: "保存中…",
    continueWaiting: "このまま待つ",
    successTitle: "メールアドレスを受け取りました",
    successDesc: "マップが完成したらすぐにお知らせします。",
    errorTitle: "保存できませんでした",
    errorDesc: "少し時間をおいてもう一度お試しください。",
    invalidEmail: "有効なメールアドレスを入力してください。",
    dismiss: "閉じる",
  },
  ko: {
    title: "1~3분 정도 걸려요…",
    subtitle: "완성되면 이메일로 알려드릴까요?",
    emailPlaceholder: "you@example.com",
    notifyMe: "알림 받기",
    submitting: "저장 중…",
    continueWaiting: "계속 기다리기",
    successTitle: "이메일을 저장했어요",
    successDesc: "지도가 완성되는 즉시 알려드릴게요.",
    errorTitle: "저장하지 못했어요",
    errorDesc: "잠시 후 다시 시도해 주세요.",
    invalidEmail: "유효한 이메일 주소를 입력해 주세요.",
    dismiss: "닫기",
  },
  pt: {
    title: "Isso pode levar de 1 a 3 minutos…",
    subtitle: "Quer que avisemos quando estiver pronto?",
    emailPlaceholder: "voce@exemplo.com",
    notifyMe: "Me avisar",
    submitting: "Salvando…",
    continueWaiting: "Continuar aguardando",
    successTitle: "Recebemos seu e-mail",
    successDesc: "Avisaremos assim que seu mapa estiver pronto.",
    errorTitle: "Não foi possível salvar o e-mail",
    errorDesc: "Tente novamente em instantes.",
    invalidEmail: "Por favor, insira um e-mail válido.",
    dismiss: "Fechar",
  },
  it: {
    title: "Potrebbero volerci 1–3 minuti…",
    subtitle: "Vuoi che ti avvisiamo quando è pronta?",
    emailPlaceholder: "tu@esempio.com",
    notifyMe: "Avvisami",
    submitting: "Salvataggio…",
    continueWaiting: "Continua ad aspettare",
    successTitle: "Abbiamo la tua email",
    successDesc: "Ti avviseremo non appena la tua mappa sarà pronta.",
    errorTitle: "Impossibile salvare l'email",
    errorDesc: "Riprova tra un istante.",
    invalidEmail: "Inserisci un indirizzo email valido.",
    dismiss: "Chiudi",
  },
  ar: {
    title: "قد يستغرق هذا من 1 إلى 3 دقائق…",
    subtitle: "هل تريد منّا إرسالها لك عبر البريد عندما تجهز؟",
    emailPlaceholder: "you@example.com",
    notifyMe: "أبلغني",
    submitting: "جارٍ الحفظ…",
    continueWaiting: "متابعة الانتظار",
    successTitle: "استلمنا بريدك",
    successDesc: "سنُعلمك فور أن تجهز خريطتك.",
    errorTitle: "تعذّر حفظ البريد",
    errorDesc: "يرجى المحاولة بعد قليل.",
    invalidEmail: "يرجى إدخال بريد إلكتروني صالح.",
    dismiss: "إغلاق",
  },
};

type ActionLabels = {
  deleteJourney: string;
  deleteConfirm: string;
  deleteSuccessTitle: string;
  deleteSuccessDesc: string;
  closeLightbox: string;
  enlargeImage: string;
  share: string;
  shareToX: string;
  shareToThreads: string;
  shareToInstagram: string;
  shareToWeChat: string;
  shareLinkCopied: string;
  weChatLinkCopied: string;
  more: string;
  rename: string;
  renamePrompt: string;
  renameSuccessTitle: string;
  renameSuccessDesc: string;
  reuse: string;
  reuseSuccessTitle: string;
  reuseSuccessDesc: string;
  delete: string;
};

const ACTION_LABELS: Record<LanguageCode, ActionLabels> = {
  en: {
    deleteJourney: "Delete journey", deleteConfirm: "Delete this past journey? This cannot be undone.",
    deleteSuccessTitle: "Journey deleted", deleteSuccessDesc: "The map was removed from your history.",
    closeLightbox: "Close", enlargeImage: "Click to enlarge",
    share: "Share", shareToX: "Share to X", shareToThreads: "Share to Threads", shareToInstagram: "Share to Instagram", shareToWeChat: "Share to WeChat",
    shareLinkCopied: "Link copied — paste it into your Instagram post or DM.",
    weChatLinkCopied: "Link copied — open WeChat and paste it into a chat or Moments post.",
    more: "More options", rename: "Rename", renamePrompt: "Enter a new title:",
    renameSuccessTitle: "Renamed", renameSuccessDesc: "The journey title was updated.",
    reuse: "Use this itinerary", reuseSuccessTitle: "Itinerary loaded", reuseSuccessDesc: "Your itinerary text was loaded into the editor.",
    delete: "Delete",
  },
  zh: {
    deleteJourney: "删除地图", deleteConfirm: "删除这段过往旅程？此操作无法撤销。",
    deleteSuccessTitle: "已删除", deleteSuccessDesc: "该地图已从历史记录中移除。",
    closeLightbox: "关闭", enlargeImage: "点击放大",
    share: "分享", shareToX: "分享到 X", shareToThreads: "分享到 Threads", shareToInstagram: "分享到 Instagram", shareToWeChat: "分享到微信",
    shareLinkCopied: "链接已复制——可粘贴到 Instagram 帖子或私信中。",
    weChatLinkCopied: "链接已复制——打开微信，粘贴到聊天或朋友圈即可分享。",
    more: "更多操作", rename: "重命名", renamePrompt: "请输入新标题：",
    renameSuccessTitle: "已重命名", renameSuccessDesc: "旅程标题已更新。",
    reuse: "再次使用此行程", reuseSuccessTitle: "已加载行程", reuseSuccessDesc: "行程文字已填入编辑框。",
    delete: "删除",
  },
  es: {
    deleteJourney: "Eliminar viaje", deleteConfirm: "¿Eliminar este viaje pasado? Esta acción no se puede deshacer.",
    deleteSuccessTitle: "Viaje eliminado", deleteSuccessDesc: "El mapa fue eliminado del historial.",
    closeLightbox: "Cerrar", enlargeImage: "Haz clic para ampliar",
    share: "Compartir", shareToX: "Compartir en X", shareToThreads: "Compartir en Threads", shareToInstagram: "Compartir en Instagram", shareToWeChat: "Compartir en WeChat",
    shareLinkCopied: "Enlace copiado — pégalo en tu publicación o mensaje de Instagram.",
    weChatLinkCopied: "Enlace copiado — abre WeChat y pégalo en un chat o en Momentos.",
    more: "Más opciones", rename: "Renombrar", renamePrompt: "Introduce un nuevo título:",
    renameSuccessTitle: "Renombrado", renameSuccessDesc: "El título del viaje fue actualizado.",
    reuse: "Reutilizar este itinerario", reuseSuccessTitle: "Itinerario cargado", reuseSuccessDesc: "Tu itinerario fue cargado en el editor.",
    delete: "Eliminar",
  },
  fr: {
    deleteJourney: "Supprimer le voyage", deleteConfirm: "Supprimer ce voyage passé ? Cette action est irréversible.",
    deleteSuccessTitle: "Voyage supprimé", deleteSuccessDesc: "La carte a été retirée de votre historique.",
    closeLightbox: "Fermer", enlargeImage: "Cliquez pour agrandir",
    share: "Partager", shareToX: "Partager sur X", shareToThreads: "Partager sur Threads", shareToInstagram: "Partager sur Instagram", shareToWeChat: "Partager sur WeChat",
    shareLinkCopied: "Lien copié — collez-le dans votre publication ou message Instagram.",
    weChatLinkCopied: "Lien copié — ouvrez WeChat et collez-le dans un chat ou sur Moments.",
    more: "Plus d'options", rename: "Renommer", renamePrompt: "Entrez un nouveau titre :",
    renameSuccessTitle: "Renommé", renameSuccessDesc: "Le titre du voyage a été mis à jour.",
    reuse: "Réutiliser cet itinéraire", reuseSuccessTitle: "Itinéraire chargé", reuseSuccessDesc: "Votre itinéraire a été chargé dans l'éditeur.",
    delete: "Supprimer",
  },
  de: {
    deleteJourney: "Reise löschen", deleteConfirm: "Diese vergangene Reise löschen? Dies kann nicht rückgängig gemacht werden.",
    deleteSuccessTitle: "Reise gelöscht", deleteSuccessDesc: "Die Karte wurde aus dem Verlauf entfernt.",
    closeLightbox: "Schließen", enlargeImage: "Zum Vergrößern klicken",
    share: "Teilen", shareToX: "Auf X teilen", shareToThreads: "Auf Threads teilen", shareToInstagram: "Auf Instagram teilen", shareToWeChat: "Auf WeChat teilen",
    shareLinkCopied: "Link kopiert — füge ihn in deinen Instagram-Beitrag oder DM ein.",
    weChatLinkCopied: "Link kopiert — öffne WeChat und füge ihn in einen Chat oder Moments-Beitrag ein.",
    more: "Weitere Optionen", rename: "Umbenennen", renamePrompt: "Neuen Titel eingeben:",
    renameSuccessTitle: "Umbenannt", renameSuccessDesc: "Der Reisetitel wurde aktualisiert.",
    reuse: "Diese Reiseroute erneut verwenden", reuseSuccessTitle: "Route geladen", reuseSuccessDesc: "Deine Reiseroute wurde in den Editor geladen.",
    delete: "Löschen",
  },
  ja: {
    deleteJourney: "旅を削除", deleteConfirm: "この過去の旅を削除しますか？元に戻せません。",
    deleteSuccessTitle: "削除しました", deleteSuccessDesc: "地図を履歴から削除しました。",
    closeLightbox: "閉じる", enlargeImage: "クリックで拡大",
    share: "シェア", shareToX: "X にシェア", shareToThreads: "Threads にシェア", shareToInstagram: "Instagram にシェア", shareToWeChat: "WeChat にシェア",
    shareLinkCopied: "リンクをコピーしました — Instagram の投稿や DM に貼り付けてください。",
    weChatLinkCopied: "リンクをコピーしました — WeChat を開いてチャットやモーメンツに貼り付けてください。",
    more: "その他", rename: "名前を変更", renamePrompt: "新しいタイトルを入力：",
    renameSuccessTitle: "変更しました", renameSuccessDesc: "旅のタイトルを更新しました。",
    reuse: "この行程を再利用", reuseSuccessTitle: "行程を読み込みました", reuseSuccessDesc: "行程テキストをエディタに読み込みました。",
    delete: "削除",
  },
  ko: {
    deleteJourney: "여행 삭제", deleteConfirm: "이 지난 여행을 삭제할까요? 되돌릴 수 없습니다.",
    deleteSuccessTitle: "삭제됨", deleteSuccessDesc: "지도가 기록에서 제거되었습니다.",
    closeLightbox: "닫기", enlargeImage: "클릭하여 확대",
    share: "공유", shareToX: "X에 공유", shareToThreads: "Threads에 공유", shareToInstagram: "Instagram에 공유", shareToWeChat: "WeChat에 공유",
    shareLinkCopied: "링크가 복사되었습니다 — Instagram 게시물이나 DM에 붙여넣으세요.",
    weChatLinkCopied: "링크가 복사되었습니다 — WeChat을 열어 채팅이나 모먼트에 붙여넣으세요.",
    more: "더 보기", rename: "이름 변경", renamePrompt: "새 제목 입력:",
    renameSuccessTitle: "변경됨", renameSuccessDesc: "여행 제목이 업데이트되었습니다.",
    reuse: "이 일정 다시 사용", reuseSuccessTitle: "일정 불러옴", reuseSuccessDesc: "일정 텍스트가 편집기에 로드되었습니다.",
    delete: "삭제",
  },
  pt: {
    deleteJourney: "Excluir viagem", deleteConfirm: "Excluir esta viagem passada? Isso não pode ser desfeito.",
    deleteSuccessTitle: "Viagem excluída", deleteSuccessDesc: "O mapa foi removido do histórico.",
    closeLightbox: "Fechar", enlargeImage: "Clique para ampliar",
    share: "Compartilhar", shareToX: "Compartilhar no X", shareToThreads: "Compartilhar no Threads", shareToInstagram: "Compartilhar no Instagram", shareToWeChat: "Compartilhar no WeChat",
    shareLinkCopied: "Link copiado — cole-o em sua publicação ou DM do Instagram.",
    weChatLinkCopied: "Link copiado — abra o WeChat e cole-o em um chat ou no Momentos.",
    more: "Mais opções", rename: "Renomear", renamePrompt: "Digite um novo título:",
    renameSuccessTitle: "Renomeado", renameSuccessDesc: "O título da viagem foi atualizado.",
    reuse: "Reutilizar este itinerário", reuseSuccessTitle: "Itinerário carregado", reuseSuccessDesc: "Seu itinerário foi carregado no editor.",
    delete: "Excluir",
  },
  it: {
    deleteJourney: "Elimina viaggio", deleteConfirm: "Eliminare questo viaggio passato? L'azione non è reversibile.",
    deleteSuccessTitle: "Viaggio eliminato", deleteSuccessDesc: "La mappa è stata rimossa dalla cronologia.",
    closeLightbox: "Chiudi", enlargeImage: "Clicca per ingrandire",
    share: "Condividi", shareToX: "Condividi su X", shareToThreads: "Condividi su Threads", shareToInstagram: "Condividi su Instagram", shareToWeChat: "Condividi su WeChat",
    shareLinkCopied: "Link copiato — incollalo nel tuo post o DM di Instagram.",
    weChatLinkCopied: "Link copiato — apri WeChat e incollalo in una chat o nei Momenti.",
    more: "Altre opzioni", rename: "Rinomina", renamePrompt: "Inserisci un nuovo titolo:",
    renameSuccessTitle: "Rinominato", renameSuccessDesc: "Il titolo del viaggio è stato aggiornato.",
    reuse: "Riutilizza questo itinerario", reuseSuccessTitle: "Itinerario caricato", reuseSuccessDesc: "L'itinerario è stato caricato nell'editor.",
    delete: "Elimina",
  },
  ar: {
    deleteJourney: "حذف الرحلة", deleteConfirm: "حذف هذه الرحلة السابقة؟ لا يمكن التراجع عن هذا الإجراء.",
    deleteSuccessTitle: "تم الحذف", deleteSuccessDesc: "تمت إزالة الخريطة من السجل.",
    closeLightbox: "إغلاق", enlargeImage: "اضغط للتكبير",
    share: "مشاركة", shareToX: "مشاركة على X", shareToThreads: "مشاركة على Threads", shareToInstagram: "مشاركة على Instagram", shareToWeChat: "مشاركة على WeChat",
    shareLinkCopied: "تم نسخ الرابط — الصقه في منشور أو رسالة Instagram.",
    weChatLinkCopied: "تم نسخ الرابط — افتح WeChat والصقه في محادثة أو في Moments.",
    more: "خيارات أخرى", rename: "إعادة تسمية", renamePrompt: "أدخل عنوانًا جديدًا:",
    renameSuccessTitle: "تمت إعادة التسمية", renameSuccessDesc: "تم تحديث عنوان الرحلة.",
    reuse: "إعادة استخدام هذه الرحلة", reuseSuccessTitle: "تم تحميل الرحلة", reuseSuccessDesc: "تم تحميل نص الرحلة في المحرر.",
    delete: "حذف",
  },
};

// Cinematic reveal modal copy. We only ship hand-crafted strings for the
// two primary locales (English + Chinese); every other language falls back
// to English at the call site to avoid bloating this file with translations
// that the product team hasn't reviewed yet.
const REVEAL_LABELS: Partial<Record<LanguageCode, RevealLabels>> & { en: RevealLabels } = {
  en: {
    headline: "this is so you.",
    subhead: "want to share it?",
    shareOnX: "Share on X",
    shareStory: "Share to Instagram",
    shareToWeChat: "Share to WeChat",
    save: "Save",
    close: "Close",
    variantSharedTitle: "Shared ✨",
    variantSavedTitle: "Saved to your device",
    variantSavedDesc: "Open Instagram and add it to your Story.",
    variantFailedTitle: "Couldn't prepare that variant — try again",
    linkCopiedTitle: "Link copied",
    instagramLinkCopiedDesc: "Open Instagram and paste it into a DM, story sticker, or your bio.",
    weChatLinkCopiedDesc: "Open WeChat and paste it into a chat or Moments post.",
  },
  zh: {
    headline: "这就是你。",
    subhead: "想要分享吗？",
    shareOnX: "分享到 X",
    shareStory: "分享到 Instagram",
    shareToWeChat: "分享到微信",
    save: "保存",
    close: "关闭",
    variantSharedTitle: "已分享 ✨",
    variantSavedTitle: "已保存到设备",
    variantSavedDesc: "打开 Instagram 添加到你的快拍。",
    variantFailedTitle: "生成失败，请重试",
    linkCopiedTitle: "链接已复制",
    instagramLinkCopiedDesc: "打开 Instagram，粘贴到私信、快拍贴纸或个人资料中。",
    weChatLinkCopiedDesc: "打开微信，粘贴到聊天或朋友圈中。",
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

  const [itinerary, setItinerary] = useState(() => readItineraryDraft().itinerary);
  // Track how the *current* itinerary text was authored so we can report
  // quick-start vs manual-typed generations on the admin dashboard.
  // - "quick_start": came from the onboarding wizard's auto-draft.
  // - "manual": typed in the textarea or reused from history. The instant
  //   the user edits a quick-start draft we still consider it "manual"
  //   since they've made it their own.
  const [itinerarySource, setItinerarySource] = useState<"quick_start" | "manual">(() => readItineraryDraft().source);
  useEffect(() => {
    saveItineraryDraft({ itinerary, source: itinerarySource });
  }, [itinerary, itinerarySource]);
  const [selectedStyleId, setSelectedStyleId] = useState<string>("");
  const [imageSize, setImageSize] = useState<GenerateItineraryRequestImageSize>("1536x1024");

  const [currentResult, setCurrentResult] = useState<{ imageBase64: string; styleId?: string; styleName: string; title?: string | null; createdAt: string; id: string; itinerary: string } | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ base64: string; alt: string } | null>(null);
  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  // Cinematic reveal modal triggered right after a successful generation.
  // Stores its own snapshot of the freshly-rendered image so dismissing
  // doesn't depend on currentResult (which the user can swap by clicking a
  // history card).
  const [reveal, setReveal] = useState<{ imageBase64: string; filename: string; shareUrl: string; shareText: string } | null>(null);
  // Onboarding wizard. Open automatically on first visit (no localStorage flag
  // and no existing journey history). The user can also re-open it any time
  // from the "Plan with wizard" header button.
  const [wizardOpen, setWizardOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [quizNotes, setQuizNotes] = useState<string>("");
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [notifyOpen, setNotifyOpen] = useState(false);
  // Coordinates the Share + "..." dropdowns so only one is ever open at a
  // time across the whole page (otherwise both can be visible simultaneously
  // since they're independent Radix DropdownMenu instances). Keys are
  // `${kind}:${prefix}` e.g. "share:result", "more:history-abc123".
  const [openMenuKey, setOpenMenuKey] = useState<string | null>(null);
  const menuOpenProps = (kind: "share" | "more", prefix: string) => {
    const key = `${kind}:${prefix}`;
    return {
      open: openMenuKey === key,
      onOpenChange: (o: boolean) => setOpenMenuKey(o ? key : (cur) => (cur === key ? null : cur)),
    };
  };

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

  const updateMutation = useUpdateGeneration({
    mutation: {
      onSuccess: (data) => {
        // Patch the cache in place — don't invalidate, since the optimistic
        // update already painted the new title and a refetch would briefly
        // flicker if it lands before the user has time to register the change.
        queryClient.setQueryData(
          getGetGenerationHistoryQueryKey(),
          (old: typeof history | undefined) =>
            old?.map((r) => (r.id === data.id ? { ...r, ...data } : r))
        );
        setCurrentResult((prev) =>
          prev && prev.id === data.id ? { ...prev, title: data.title ?? null } : prev
        );
        toast({ title: a.renameSuccessTitle, description: a.renameSuccessDesc });
      },
      onError: (error) => {
        // Optimistic update failed — refetch to restore truth.
        queryClient.invalidateQueries({ queryKey: getGetGenerationHistoryQueryKey() });
        toast({ variant: "destructive", title: t.errorTitle, description: error.message || t.errorDesc });
      },
    },
  });

  const handleRename = (id: string) => {
    setEditingTitleId(id);
  };

  const handleSaveTitle = (id: string, next: string, prevTitle: string | null | undefined) => {
    setEditingTitleId(null);
    const trimmed = next.trim();
    if (!trimmed || trimmed === (prevTitle ?? "")) return;
    // Optimistic: paint immediately, then mutate.
    queryClient.setQueryData(
      getGetGenerationHistoryQueryKey(),
      (old: typeof history | undefined) =>
        old?.map((r) => (r.id === id ? { ...r, title: trimmed } : r))
    );
    setCurrentResult((prev) => (prev && prev.id === id ? { ...prev, title: trimmed } : prev));
    updateMutation.mutate({ id, data: { title: trimmed } });
  };

  const handleReuseItinerary = (text: string) => {
    setItinerary(text);
    setItinerarySource("manual");
    toast({ title: a.reuseSuccessTitle, description: a.reuseSuccessDesc });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const revealLabels: RevealLabels = REVEAL_LABELS[language] ?? REVEAL_LABELS.en;

  // Build the social-share copy. We hand-craft templates for en + zh and
  // fall back to en for everything else so the post still reads naturally
  // on X/Threads. The journey title (e.g. "Classic Paris Experience") is
  // the most evocative thing we have without re-parsing the itinerary, so
  // it leads the line; if the model didn't return a title we drop back to
  // the style name only.
  const buildShareText = (titleOrHeading: string): string => {
    const trimmed = titleOrHeading.trim();
    if (language === "zh") {
      return `${trimmed} —— 这就是我心中的完美行程 ✨\nJourika 帮我做成了一张地图，太上头了 👀`;
    }
    return `${trimmed} — this is exactly how I'd do it ✨\nJourika turned this into a map and now I'm obsessed 👀`;
  };

  const journeyActionLabels: JourneyActionLabels = {
    share: a.share,
    shareToX: a.shareToX,
    shareToThreads: a.shareToThreads,
    shareToInstagram: a.shareToInstagram,
    shareToWeChat: a.shareToWeChat,
    shareLinkCopied: a.shareLinkCopied,
    weChatLinkCopied: a.weChatLinkCopied,
    more: a.more,
    rename: a.rename,
    reuse: a.reuse,
    delete: a.delete,
  };

  const { data: styles, isLoading: isLoadingStyles } = useGetStyles({
    query: { queryKey: getGetStylesQueryKey() }
  });
  const defaultStyles = (styles ?? []).filter((style) =>
    (!style.origin || style.origin === "preset") && !RETIRED_DEFAULT_STYLE_IDS.has(style.id)
  );
  const galleryStyles = (styles ?? []).filter((style) => style.origin === "curated" || style.origin === "x");

  const { data: history, isLoading: isLoadingHistory } = useGetGenerationHistory({
    query: { queryKey: getGetGenerationHistoryQueryKey() }
  });

  const abortRef = useRef<AbortController | null>(null);
  // Persistent inline error shown in the result panel when generation fails.
  // Toasts can auto-dismiss while the user is on another tab, leaving the
  // page in an empty state with no indication of what happened. This stays
  // visible until the user starts another generation or dismisses it.
  const [lastError, setLastError] = useState<string | null>(null);

  const generateMutation = useGenerateItineraryImage({
    mutation: {
      mutationFn: async ({ data }) => {
        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;
        return generateItineraryImage(data, { signal: controller.signal });
      },
      onSuccess: (data) => {
        // Server may return an error envelope inside a 200 response when the
        // long-running generation fails after headers have been flushed for
        // proxy keepalive. Detect that case and route to the error toast.
        const maybeError = data as unknown as { error?: string; message?: string };
        if (maybeError && typeof maybeError.error === "string") {
          const desc = maybeError.message || t.errorDesc;
          setLastError(desc);
          toast({
            variant: "destructive",
            title: t.errorTitle,
            description: desc,
          });
          return;
        }

        setLastError(null);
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
          itinerary,
        });

        // Open the cinematic reveal — the success toast becomes redundant
        // when we have a full-screen celebratory moment, so skip it here.
        setReveal({
          imageBase64: data.imageBase64,
          filename: `journey-${data.id}.png`,
          shareUrl: `${window.location.origin}/api/share/${data.id}`,
          shareText: buildShareText(data.title || styleName),
        });
      },
      onError: (error) => {
        const err = error as unknown as { name?: string };
        if (err?.name === "AbortError") {
          // User-initiated cancellation — silent.
          return;
        }
        const desc = error.message || t.errorDesc;
        setLastError(desc);
        toast({
          variant: "destructive",
          title: t.errorTitle,
          description: desc,
        });
      }
    }
  });

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    generateMutation.reset();
  };

  const search = useSearch();
  const styleParam = new URLSearchParams(search).get("style");
  const appliedStyleParamRef = useRef<string | null>(null);
  const [styleParamError, setStyleParamError] = useState<string | null>(null);
  useEffect(() => {
    if (!styleParam) {
      appliedStyleParamRef.current = null;
      setStyleParamError(null);
    }
  }, [styleParam]);
  useEffect(() => {
    if (!styles || styles.length === 0) return;
    const selectableStyles = styles.filter((style) => !RETIRED_DEFAULT_STYLE_IDS.has(style.id));
    if (!selectableStyles.length) return;
    if (styleParam && appliedStyleParamRef.current !== styleParam) {
      appliedStyleParamRef.current = styleParam;
      if (selectableStyles.some((s) => s.id === styleParam)) {
        setSelectedStyleId(styleParam);
        setStyleParamError(null);
        return;
      }
      setStyleParamError(styleParam);
    }
    if (!selectableStyles.some((s) => s.id === selectedStyleId)) setSelectedStyleId(selectableStyles[0].id);
  }, [styles, selectedStyleId, styleParam]);

  // Shared-link landing: when someone opens /api/share/:id the server
  // bounces them here with ?share=<id>. Fetch that generation publicly,
  // prefill the itinerary + selected style, and surface the rendered map
  // as the "current result" so the visitor sees the same image the
  // sharer posted. Suppress the first-visit wizard in that case — the
  // visitor came in for a specific journey, not the onboarding flow.
  // Run once on mount; strip the query param so a refresh doesn't keep
  // re-applying it.
  const sharePrefillTriedRef = useRef(false);
  // True from mount until the shared generation finishes loading (or
  // fails). Drives a skeleton/spinner over the result panel so visitors
  // see something is happening instead of an empty placeholder while the
  // ~3 MB image streams down. Initialized synchronously off the URL so
  // the very first render already shows the spinner — flipping it in an
  // effect would briefly flash the empty state.
  const [isShareLoading, setIsShareLoading] = useState(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).has("share");
  });
  useEffect(() => {
    if (sharePrefillTriedRef.current) return;
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const shareId = params.get("share");
    if (!shareId) return;
    sharePrefillTriedRef.current = true;
    setWizardOpen(false);
    (async () => {
      try {
        const res = await fetch(`/api/share/${encodeURIComponent(shareId)}/data`, {
          headers: { Accept: "application/json" },
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          id: string;
          title: string | null;
          itinerary: string;
          styleId: string;
          styleName: string;
          language: string;
          imageBase64: string;
          createdAt: string;
        };
        setItinerary(data.itinerary);
        setItinerarySource("manual");
        setSelectedStyleId(data.styleId);
        setCurrentResult({
          id: data.id,
          imageBase64: data.imageBase64,
          styleId: data.styleId,
          styleName: data.styleName,
          title: data.title,
          createdAt: data.createdAt,
          itinerary: data.itinerary,
        });
        toast({ title: a.reuseSuccessTitle, description: a.reuseSuccessDesc });
      } catch {
        // Silent fail: visitor still lands on the home page and can use
        // it normally; we just couldn't prefill.
      } finally {
        setIsShareLoading(false);
        // Clean the URL so a refresh doesn't re-trigger the fetch.
        const url = new URL(window.location.href);
        url.searchParams.delete("share");
        window.history.replaceState({}, "", url.toString());
      }
    })();
  }, [a.reuseSuccessDesc, a.reuseSuccessTitle, toast]);

  // First-visit wizard auto-open. Fire as soon as the page mounts on any
  // browser that hasn't been onboarded yet — even returning users with prior
  // history get the wizard once, since this is the primary CTA for the MVP.
  useEffect(() => {
    // Don't pop the onboarding wizard over a shared-link landing — the
    // visitor came in for someone else's specific journey, not to start
    // their own from scratch. The share-prefill effect runs in the same
    // mount tick and would otherwise be visually overridden by this one.
    if (typeof window !== "undefined" &&
        (new URLSearchParams(window.location.search).has("share") ||
         new URLSearchParams(window.location.search).has("style"))) {
      return;
    }
    try {
      if (localStorage.getItem("jourika_onboarded_v2") === "1") return;
    } catch {
      // localStorage unavailable (private mode) — just show the wizard.
    }
    setWizardOpen(true);
  }, []);

  const [loadingMsgIdx, setLoadingMsgIdx] = useState(0);
  useEffect(() => {
    if (generateMutation.isPending || isShareLoading) {
      const interval = setInterval(() => {
        setLoadingMsgIdx((prev) => (prev + 1) % t.loadingMessages.length);
      }, 3000);
      return () => clearInterval(interval);
    } else {
      setLoadingMsgIdx(0);
    }
    return undefined;
  }, [generateMutation.isPending, isShareLoading, t.loadingMessages.length]);

  // Image generation can take 30-250s. After ~3s of waiting, slide up a
  // soft card offering to email the user when the map is ready. We auto-
  // hide the card the moment the request resolves (success or error) so
  // it doesn't linger over the result.
  useEffect(() => {
    if (!generateMutation.isPending) {
      setNotifyOpen(false);
      return undefined;
    }
    const timer = setTimeout(() => setNotifyOpen(true), 3000);
    return () => clearTimeout(timer);
  }, [generateMutation.isPending]);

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

    setLastError(null);
    generateMutation.mutate({
      data: {
        itinerary,
        styleId: selectedStyleId,
        language: language as GenerateItineraryRequestLanguage,
        imageSize,
        source: itinerarySource,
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
            <Compass className="w-7 h-7 text-primary animate-jourika-compass" />
            <img
              src={jourikaLogo}
              alt={t.title}
              className="h-20 w-auto select-none animate-jourika-logo origin-left -my-4"
              draggable={false}
              data-testid="img-header-logo"
            />
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/explore"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md text-sm font-medium text-primary hover:bg-primary/10 transition-colors"
              data-testid="link-explore"
            >
              <Compass className="w-4 h-4" />
              Explore
            </Link>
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
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setFeedbackOpen(true)}
              aria-label={language === "zh" ? "发送反馈" : "Send feedback"}
              title={language === "zh" ? "发送反馈" : "Send feedback"}
              data-testid="button-open-feedback"
              className="h-9 w-9"
            >
              <MessageSquare className="w-4 h-4" />
            </Button>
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
          <div className="lg:col-span-7 space-y-6">
            <div
              className={
                TRAVEL_QUIZ_ENABLED
                  ? "grid grid-cols-1 sm:grid-cols-2 gap-3"
                  : "grid grid-cols-1 gap-3"
              }
            >
              <Button
                type="button"
                variant="default"
                size="lg"
                onClick={() => setWizardOpen(true)}
                data-testid="button-open-wizard"
                className="gap-2 h-12 text-base font-semibold shadow-sm w-full"
              >
                <Wand2 className="w-4 h-4" />
                <span>{language === "zh" ? "快速开始" : "Quick start"}</span>
              </Button>
              {TRAVEL_QUIZ_ENABLED && (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => setQuizOpen(true)}
                  data-testid="button-discover-style"
                  className="gap-2 h-12 text-base font-semibold"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {language === "zh" ? "旅行小测" : "Travel quiz"}
                  </span>
                </Button>
              )}
            </div>

            <Card className="border-border/60 shadow-sm">
              <CardContent className="p-6 space-y-6">

                <div className="space-y-3">
                  <label className="text-sm font-semibold flex items-center gap-2 text-foreground">
                    <Map className="w-4 h-4 text-primary" />
                    {t.itineraryLabel}
                  </label>
                  <div className="relative">
                    <Textarea
                      data-testid="textarea-itinerary"
                      placeholder={t.placeholder}
                      value={itinerary}
                      onChange={(e) => { setItinerary(e.target.value); setItinerarySource("manual"); }}
                      className="min-h-[200px] resize-y bg-white focus-visible:ring-primary/50 pr-10"
                    />
                    {itinerary.length > 0 && (
                      <button
                        type="button"
                        onClick={() => { setItinerary(""); setItinerarySource("manual"); }}
                        aria-label={t.clearItinerary}
                        title={t.clearItinerary}
                        className="absolute top-2 right-2 inline-flex items-center justify-center w-7 h-7 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                        data-testid="button-clear-itinerary"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-sm font-semibold flex items-center gap-2 text-foreground">
                    <Sparkles className="w-4 h-4 text-primary" />
                    {t.styleLabel}
                  </label>
                  {styleParamError && (
                    <div role="alert" className="text-sm rounded-lg border border-destructive/40 bg-destructive/5 p-3 flex items-start justify-between gap-2" data-testid="alert-style-invalid">
                      <span>The style link you followed ("{styleParamError}") is no longer available. Pick another style below, or <Link href="/explore" className="underline text-primary">browse Explore</Link>.</span>
                      <button type="button" onClick={() => setStyleParamError(null)} aria-label="Dismiss" data-testid="button-dismiss-style-error"><X className="w-4 h-4" /></button>
                    </div>
                  )}
                  {isLoadingStyles ? (
                    <div className="grid grid-cols-4 gap-2">
                      {[1,2,3,4,5,6,7,8].map(i => <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />)}
                    </div>
                  ) : (
                    <div className="space-y-5">
                      <section aria-labelledby="default-styles-heading" data-testid="section-default-styles">
                        <h3 id="default-styles-heading" className="text-sm font-medium mb-2">
                          {language === "zh" ? "默认风格" : "Default styles"}
                        </h3>
                        <StyleOptions
                          styles={defaultStyles}
                          fourColumns
                          selectedId={selectedStyleId}
                          onSelect={setSelectedStyleId}
                          getLabel={(style) => getStyleTranslation(style, language).name}
                          presetPreviews={STYLE_PREVIEW_URLS}
                        />
                      </section>
                      {galleryStyles.length > 0 && (
                        <section aria-labelledby="gallery-styles-heading" className="border-t border-border pt-4" data-testid="section-gallery-styles">
                          <div className="flex items-center justify-between gap-3 mb-1">
                            <h3 id="gallery-styles-heading" className="text-sm font-medium">
                              {language === "zh" ? "探索风格图库" : "Explore gallery"}
                            </h3>
                            <Link href="/explore" className="text-xs text-primary hover:underline" data-testid="link-full-style-gallery">
                              {language === "zh" ? "查看完整图库" : "View full gallery"}
                            </Link>
                          </div>
                          <p className="text-xs text-muted-foreground mb-3">
                            {language === "zh" ? "精选及 X 上发现的旅行地图风格，与默认风格独立展示。" : "Curated and X-discovered map styles, separate from the default collection."}
                          </p>
                          <StyleOptions
                            styles={galleryStyles}
                            selectedId={selectedStyleId}
                            onSelect={setSelectedStyleId}
                            getLabel={(style) => getStyleTranslation(style, language).name}
                            presetPreviews={STYLE_PREVIEW_URLS}
                          />
                        </section>
                      )}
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
                    className="justify-start flex-wrap"
                    data-testid="toggle-image-size"
                  >
                    <ToggleGroupItem value="1536x1024" aria-label="Landscape" className="px-4 flex items-center gap-1.5">
                      <span>{t.landscape}</span>
                      <span className="text-[10px] opacity-60 font-mono">3:2</span>
                    </ToggleGroupItem>
                    <ToggleGroupItem value="1024x1024" aria-label="Square" className="px-4 flex items-center gap-1.5">
                      <span>{t.square}</span>
                      <span className="text-[10px] opacity-60 font-mono">1:1</span>
                    </ToggleGroupItem>
                    <ToggleGroupItem value="1024x1536" aria-label="Portrait" className="px-4 flex items-center gap-1.5">
                      <span>{t.portrait}</span>
                      <span className="text-[10px] opacity-60 font-mono">2:3</span>
                    </ToggleGroupItem>
                    <ToggleGroupItem value="1152x1536" aria-label="Portrait 3:4" className="px-4 flex items-center gap-1.5">
                      <span>{t.portrait}</span>
                      <span className="text-[10px] opacity-60 font-mono">3:4</span>
                    </ToggleGroupItem>
                    <ToggleGroupItem value="864x1536" aria-label="Portrait 9:16" className="px-4 flex items-center gap-1.5">
                      <span>{t.portrait}</span>
                      <span className="text-[10px] opacity-60 font-mono">9:16</span>
                    </ToggleGroupItem>
                  </ToggleGroup>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="lg"
                    className="flex-1 h-14 text-lg font-serif"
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
                  {generateMutation.isPending && (
                    <Button
                      type="button"
                      size="lg"
                      variant="outline"
                      className="h-14 w-14 p-0 shrink-0"
                      onClick={handleStop}
                      aria-label="Stop"
                      title="Stop"
                      data-testid="button-stop"
                    >
                      <Square className="w-5 h-5 fill-current" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-5 lg:h-full">
            <div className="lg:sticky lg:top-24 lg:h-full space-y-3">
              {lastError && currentResult ? (
                <div
                  className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 flex items-start gap-3"
                  data-testid="result-error-banner"
                >
                  <X className="w-4 h-4 text-destructive/70 mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-serif font-semibold text-sm text-foreground">{t.errorTitle}</p>
                    <p className="font-serif text-xs text-muted-foreground break-words">{lastError}</p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setLastError(null)}
                    data-testid="button-dismiss-error-banner"
                    aria-label="Dismiss"
                    className="h-6 w-6 p-0 shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ) : null}
              {currentResult ? (
                <div className="space-y-4 animate-in fade-in zoom-in duration-500 lg:h-full lg:flex lg:flex-col">
                  <div className="group relative w-full lg:flex-1 lg:min-h-0">
                    <button
                      type="button"
                      onClick={() => setLightboxImage({
                        base64: currentResult.imageBase64,
                        alt: currentResult.title
                          ? `${currentResult.styleName} · ${currentResult.title}`
                          : currentResult.styleName,
                      })}
                      aria-label={a.enlargeImage}
                      className="block w-full lg:h-full rounded-2xl overflow-hidden shadow-xl border border-border/50 bg-white p-2 cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                      data-testid="button-enlarge-result"
                    >
                      <img
                        src={`data:image/png;base64,${currentResult.imageBase64}`}
                        alt="Generated Jourika Map"
                        data-testid="img-result"
                        className="w-full h-auto lg:h-full lg:object-contain object-cover rounded-xl"
                      />
                      <div className="absolute bottom-4 right-4 inline-flex items-center justify-center w-10 h-10 rounded-full bg-black/40 text-white opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-visible:opacity-100 transition-opacity backdrop-blur-sm pointer-events-none">
                        <Maximize2 className="w-4 h-4" />
                      </div>
                    </button>
                    <div className="absolute top-4 right-4 z-10 flex gap-2 opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-within:opacity-100 transition-opacity pointer-events-none [&>*]:pointer-events-auto">
                      <ShareMenu
                        imageBase64={currentResult.imageBase64}
                        filename={`journey-${currentResult.id}.png`}
                        shareText={buildShareText(currentResult.title || currentResult.styleName)}
                        shareUrl={`${window.location.origin}/api/share/${currentResult.id}`}
                        labels={journeyActionLabels}
                        onToast={toast}
                        testIdPrefix="result"
                        {...menuOpenProps("share", "result")}
                      />
                      <ActionsMenu
                        labels={journeyActionLabels}
                        onRename={() => handleRename(currentResult.id)}
                        onReuse={() => handleReuseItinerary(currentResult.itinerary)}
                        onDelete={() => handleDeleteJourney(currentResult.id)}
                        isBusy={deleteMutation.isPending && deleteMutation.variables?.id === currentResult.id}
                        testIdPrefix="result"
                        {...menuOpenProps("more", "result")}
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between px-2">
                    <div className="space-y-1">
                      <div className="font-serif font-medium text-lg flex items-center gap-1 flex-wrap">
                        {(() => {
                          const matched = currentResult.styleId ? styles?.find(s => s.id === currentResult.styleId) : undefined;
                          const styleName = matched ? getStyleTranslation(matched, language).name : currentResult.styleName;
                          const isEditingThis = editingTitleId === currentResult.id;
                          const showTitle = !!currentResult.title || isEditingThis;
                          return (
                            <>
                              <span>{styleName}</span>
                              {showTitle && <span className="text-muted-foreground">·</span>}
                              {showTitle && (
                                <InlineTitle
                                  value={currentResult.title ?? ""}
                                  isEditing={isEditingThis}
                                  onSave={(v) => handleSaveTitle(currentResult.id, v, currentResult.title ?? null)}
                                  onCancel={() => setEditingTitleId(null)}
                                  placeholder={a.rename}
                                  className="font-serif font-medium"
                                  inputClassName="text-lg"
                                  testId="result-title"
                                />
                              )}
                            </>
                          );
                        })()}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatDate(currentResult.createdAt)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadDataUrl(`data:image/png;base64,${currentResult.imageBase64}`, `journey-${currentResult.id}.png`)}
                      data-testid="button-download"
                      className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2"
                    >
                      <Download className="w-4 h-4" />
                      {t.download}
                    </button>
                  </div>
                </div>
              ) : isShareLoading ? (
                <div className="aspect-[4/3] lg:aspect-auto lg:h-full rounded-2xl border border-border/50 bg-gradient-to-br from-muted/60 to-muted/20 flex flex-col items-center justify-center text-muted-foreground p-8 text-center space-y-4 relative animate-pulse">
                  <Loader2 className="w-12 h-12 animate-spin text-primary" />
                  <p className="font-serif max-w-sm">{t.loadingMessages[loadingMsgIdx % t.loadingMessages.length]}</p>
                </div>
              ) : lastError ? (
                <div
                  className="aspect-[4/3] lg:aspect-auto lg:h-full rounded-2xl border-2 border-dashed border-destructive/40 bg-destructive/5 flex flex-col items-center justify-center p-8 text-center space-y-4"
                  data-testid="result-error"
                >
                  <X className="w-12 h-12 text-destructive/70" />
                  <div className="space-y-2 max-w-sm">
                    <p className="font-serif font-semibold text-foreground">{t.errorTitle}</p>
                    <p className="font-serif text-sm text-muted-foreground break-words">{lastError}</p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setLastError(null)}
                    data-testid="button-dismiss-error"
                    aria-label="Dismiss"
                  >
                    <X className="w-4 h-4" />
                  </Button>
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
                          createdAt: record.createdAt,
                          itinerary: record.itinerary,
                        });
                        // Only load the image into the result panel — do NOT
                        // overwrite whatever the user is currently typing in
                        // the editor. To reuse the itinerary text, they can
                        // open the "..." menu → "Use this itinerary".
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      data-testid={`button-load-${record.id}`}
                      className="block w-full text-left cursor-pointer"
                    >
                      <div className="aspect-square rounded-xl overflow-hidden border border-border/50 bg-white p-1 shadow-sm transition-transform duration-300 group-hover:-translate-y-1 group-hover:shadow-md">
                        <img
                          src={`data:image/png;base64,${record.imageBase64}`}
                          alt={heading}
                          className="w-full h-full object-cover rounded-lg"
                        />
                      </div>
                    </button>
                    {/* Title + meta sit OUTSIDE the load-button so the inline
                        rename input can take focus without bubbling a click
                        that would re-load the journey. */}
                    <div className="mt-3">
                      <div className={`font-serif font-medium flex items-center gap-1 flex-wrap ${editingTitleId === record.id ? "" : "line-clamp-1"}`}>
                        {(() => {
                          const isEditingThis = editingTitleId === record.id;
                          const showTitle = !!record.title || isEditingThis;
                          return (
                            <>
                              <span>{localizedName}</span>
                              {showTitle && <span className="text-muted-foreground">·</span>}
                              {showTitle && (
                                <InlineTitle
                                  value={record.title ?? ""}
                                  isEditing={isEditingThis}
                                  onSave={(v) => handleSaveTitle(record.id, v, record.title)}
                                  onCancel={() => setEditingTitleId(null)}
                                  placeholder={a.rename}
                                  className="font-serif font-medium"
                                  testId={`history-${record.id}-title`}
                                />
                              )}
                            </>
                          );
                        })()}
                      </div>
                      <div className="text-xs text-muted-foreground truncate">{record.itinerary}</div>
                      <div className="text-[10px] text-muted-foreground/70 mt-1">{formatDate(record.createdAt)}</div>
                    </div>
                    <div className="absolute top-2 right-2 z-10 flex gap-2 opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-within:opacity-100 transition-opacity pointer-events-none [&>*]:pointer-events-auto">
                      <ShareMenu
                        imageBase64={record.imageBase64}
                        filename={`journey-${record.id}.png`}
                        shareText={buildShareText(record.title || record.styleName)}
                        shareUrl={`${window.location.origin}/api/share/${record.id}`}
                        labels={journeyActionLabels}
                        onToast={toast}
                        testIdPrefix={`history-${record.id}`}
                        {...menuOpenProps("share", `history-${record.id}`)}
                      />
                      <ActionsMenu
                        labels={journeyActionLabels}
                        onRename={() => handleRename(record.id)}
                        onReuse={() => handleReuseItinerary(record.itinerary)}
                        onDelete={() => handleDeleteJourney(record.id)}
                        isBusy={isDeleting}
                        testIdPrefix={`history-${record.id}`}
                        {...menuOpenProps("more", `history-${record.id}`)}
                      />
                    </div>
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

      <FeedbackDialog
        open={feedbackOpen}
        language={language}
        onClose={() => setFeedbackOpen(false)}
        onSuccess={(title, description) => toast({ title, description })}
        onError={(title, description) => toast({ title, description, variant: "destructive" })}
      />

      <NotifyCard
        open={notifyOpen && generateMutation.isPending}
        language={language}
        labels={NOTIFY_LABELS[language] ?? NOTIFY_LABELS.en}
        onClose={() => setNotifyOpen(false)}
        onSuccess={(title, description) => toast({ title, description })}
        onError={(title, description) => toast({ variant: "destructive", title, description })}
      />

      {TRAVEL_QUIZ_ENABLED && (
      <TravelQuiz
        open={quizOpen}
        language={language}
        onClose={() => setQuizOpen(false)}
        onComplete={(result: QuizResult) => {
          setQuizNotes(result.notes);
          setQuizOpen(false);
          setWizardOpen(true);
          toast({
            title: language === "zh" ? `你是 ${result.name} ✨` : `You are ${result.name} ✨`,
            description:
              language === "zh"
                ? "已把你的风格写进行程备注，开始规划吧。"
                : "We've added your style to the trip brief. Let's plan.",
          });
        }}
      />
      )}

      <OnboardingWizard
        open={wizardOpen}
        language={language}
        initialNotes={quizNotes || undefined}
        onClose={() => {
          setWizardOpen(false);
          setQuizNotes("");
          try { localStorage.setItem("jourika_onboarded_v2", "1"); } catch { /* ignore */ }
        }}
        onComplete={({ itinerary: drafted }) => {
          setItinerary(drafted);
          setItinerarySource("quick_start");
          toast({
            title: language === "zh" ? "行程已就绪" : "Itinerary ready",
            description: language === "zh" ? "选个风格然后生成地图吧。" : "Pick a style and hit generate.",
          });
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onError={(title, description) => toast({ variant: "destructive", title, description })}
      />

      <RevealScreen
        open={!!reveal}
        imageBase64={reveal?.imageBase64 ?? ""}
        filename={reveal?.filename ?? "journey.png"}
        shareUrl={reveal?.shareUrl}
        shareText={reveal?.shareText}
        labels={revealLabels}
        onClose={() => setReveal(null)}
        onToast={toast}
      />
    </div>
  );
}
