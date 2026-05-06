import { Feather } from "@expo/vector-icons";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useQueryClient } from "@tanstack/react-query";
import * as FileSystem from "expo-file-system";
import * as Haptics from "expo-haptics";
import * as Sharing from "expo-sharing";
import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  getGetGenerationHistoryQueryKey,
  getGetStylesQueryKey,
  useGenerateItineraryImage,
  useGetGenerationHistory,
  useGetStyles,
} from "@workspace/api-client-react";

import { useColors } from "@/hooks/useColors";
import { useLanguage } from "@/context/LanguageContext";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const IMAGE_SIZES = [
  { id: "1536x1024", label: "Landscape", labelCn: "横版", icon: "📐" },
  { id: "1024x1024", label: "Square", labelCn: "方形", icon: "⬛" },
  { id: "1024x1536", label: "Portrait", labelCn: "竖版", icon: "📱" },
] as const;

const LOADING_MESSAGES_EN = [
  "Painting your journey...",
  "Sketching the route...",
  "Adding landmark icons...",
  "Mixing colors...",
  "Almost there...",
  "Finishing touches...",
];

const LOADING_MESSAGES_ZH = [
  "正在绘制您的旅程...",
  "描绘行进路线...",
  "添加地标图标...",
  "调配色彩...",
  "即将完成...",
  "最后润色...",
];

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { language, toggleLanguage } = useLanguage();
  const isChinese = language === "zh";

  const [itinerary, setItinerary] = useState("");
  const [selectedStyleId, setSelectedStyleId] = useState<string>("");
  const [selectedSize, setSelectedSize] = useState<string>("1536x1024");
  const [resultImage, setResultImage] = useState<{ base64: string; id: string; styleName: string; title?: string | null; prompt: string } | null>(null);
  const [fullScreenVisible, setFullScreenVisible] = useState(false);
  const [loadingMsgIdx, setLoadingMsgIdx] = useState(0);
  const loadingInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  const { data: styles = [], isLoading: stylesLoading } = useGetStyles({
    query: { queryKey: getGetStylesQueryKey() },
  });

  const { data: history = [] } = useGetGenerationHistory({
    query: { queryKey: getGetGenerationHistoryQueryKey() },
  });

  const generateMutation = useGenerateItineraryImage();

  const startLoadingMessages = useCallback(() => {
    let idx = 0;
    loadingInterval.current = setInterval(() => {
      idx = (idx + 1) % LOADING_MESSAGES_EN.length;
      setLoadingMsgIdx(idx);
    }, 3000);
  }, []);

  const stopLoadingMessages = useCallback(() => {
    if (loadingInterval.current) {
      clearInterval(loadingInterval.current);
      loadingInterval.current = null;
    }
  }, []);

  const handleGenerate = useCallback(async () => {
    if (!itinerary.trim()) {
      Alert.alert(
        isChinese ? "请输入行程" : "Enter Itinerary",
        isChinese ? "请先描述您的旅行计划" : "Please describe your travel plan first."
      );
      return;
    }
    if (!selectedStyleId) {
      Alert.alert(
        isChinese ? "请选择风格" : "Choose a Style",
        isChinese ? "请选择一种插画风格" : "Please select an illustration style."
      );
      return;
    }

    Keyboard.dismiss();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLoadingMsgIdx(0);
    startLoadingMessages();

    try {
      const result = await generateMutation.mutateAsync({
        data: {
          itinerary: itinerary.trim(),
          styleId: selectedStyleId,
          language,
          imageSize: selectedSize as "1024x1024" | "1536x1024" | "1024x1536",
        },
      });

      // Server may return an error envelope inside a 200 response when the
      // long-running generation fails after headers have been flushed for
      // proxy keepalive. Treat that as a thrown error.
      const maybeError = result as unknown as { error?: string; message?: string };
      if (maybeError && typeof maybeError.error === "string") {
        throw new Error(maybeError.message ?? "generation_failed");
      }

      const style = styles.find((s) => s.id === selectedStyleId);
      setResultImage({
        base64: result.imageBase64,
        id: result.id,
        styleName: (isChinese ? style?.translations?.zh?.name : style?.translations?.en?.name) ?? style?.translations?.en?.name ?? "",
        title: result.title ?? null,
        prompt: result.prompt,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: getGetGenerationHistoryQueryKey() });
    } catch {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        isChinese ? "生成失败" : "Generation Failed",
        isChinese ? "图像生成失败，请重试。" : "Image generation failed. Please try again."
      );
    } finally {
      stopLoadingMessages();
    }
  }, [itinerary, selectedStyleId, selectedSize, language, generateMutation, queryClient, startLoadingMessages, stopLoadingMessages, styles, isChinese]);

  const handleDownload = useCallback(async (imageData?: typeof resultImage) => {
    const target = imageData ?? resultImage;
    if (!target) return;
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (Platform.OS === "web") {
        // Web: create a temporary anchor and trigger download
        const link = document.createElement("a");
        link.href = `data:image/png;base64,${target.base64}`;
        link.download = `travel-map-${Date.now()}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        const filename = `travel-map-${Date.now()}.png`;
        const fileUri = `${FileSystem.documentDirectory}${filename}`;
        await FileSystem.writeAsStringAsync(fileUri, target.base64, {
          encoding: FileSystem.EncodingType.Base64,
        });
        const isAvailable = await Sharing.isAvailableAsync();
        if (isAvailable) {
          await Sharing.shareAsync(fileUri, { mimeType: "image/png" });
        } else {
          Alert.alert(
            isChinese ? "已保存" : "Saved",
            isChinese ? "图片已保存到设备" : "Image saved to device."
          );
        }
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch {
      Alert.alert(isChinese ? "保存失败" : "Save Failed", isChinese ? "无法保存图片" : "Could not save the image.");
    }
  }, [resultImage, isChinese]);

  const tabBarHeight = useBottomTabBarHeight();
  const styles_data = styles;
  const isGenerating = generateMutation.isPending;

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingTop: insets.top + (Platform.OS === "web" ? 67 : 12),
      paddingHorizontal: 20,
      paddingBottom: 12,
      backgroundColor: colors.background,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    headerTitle: { fontSize: 22, fontWeight: "700", color: colors.foreground, fontFamily: "Inter_700Bold" },
    headerSubtitle: { fontSize: 13, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
    langBtn: {
      backgroundColor: colors.secondary,
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
    },
    langBtnText: { fontSize: 13, fontWeight: "600", color: colors.foreground, fontFamily: "Inter_600SemiBold" },
    section: { paddingHorizontal: 20, marginBottom: 16 },
    label: { fontSize: 13, fontWeight: "600", color: colors.mutedForeground, fontFamily: "Inter_600SemiBold", marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.8 },
    textarea: {
      backgroundColor: colors.card,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      fontSize: 15,
      color: colors.foreground,
      fontFamily: "Inter_400Regular",
      minHeight: 120,
      textAlignVertical: "top",
    },
    stylePill: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 14,
      paddingVertical: 10,
      backgroundColor: colors.card,
      borderRadius: 24,
      borderWidth: 1.5,
      borderColor: colors.border,
      marginRight: 10,
      gap: 7,
    },
    stylePillSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    stylePillText: { fontSize: 14, fontWeight: "600", color: colors.foreground, fontFamily: "Inter_600SemiBold" },
    stylePillTextSelected: { color: "#fff" },
    sizeRow: { flexDirection: "row", gap: 10 },
    sizeBtn: {
      flex: 1,
      paddingVertical: 10,
      backgroundColor: colors.card,
      borderRadius: 10,
      borderWidth: 1.5,
      borderColor: colors.border,
      alignItems: "center",
    },
    sizeBtnSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
    sizeBtnText: { fontSize: 13, fontWeight: "600", color: colors.foreground, fontFamily: "Inter_600SemiBold" },
    sizeBtnTextSelected: { color: "#fff" },
    generateBtn: {
      marginHorizontal: 20,
      marginBottom: 20,
      backgroundColor: colors.primary,
      borderRadius: 16,
      paddingVertical: 17,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 10,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.35,
      shadowRadius: 8,
      elevation: 6,
    },
    generateBtnDisabled: { opacity: 0.7 },
    generateBtnText: { fontSize: 17, fontWeight: "700", color: "#fff", fontFamily: "Inter_700Bold" },
    loadingMsg: { fontSize: 14, color: "rgba(255,255,255,0.85)", fontFamily: "Inter_400Regular" },
    resultCard: {
      marginHorizontal: 20,
      marginBottom: 20,
      borderRadius: 20,
      overflow: "hidden",
      backgroundColor: colors.card,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.12,
      shadowRadius: 16,
      elevation: 8,
    },
    resultImage: { width: "100%", height: 220 },
    resultFooter: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 14,
    },
    resultStyle: { fontSize: 14, fontWeight: "600", color: colors.foreground, fontFamily: "Inter_600SemiBold" },
    downloadBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: colors.secondary,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 20,
    },
    downloadBtnText: { fontSize: 13, fontWeight: "600", color: colors.foreground, fontFamily: "Inter_600SemiBold" },
    historyTitle: { fontSize: 16, fontWeight: "700", color: colors.foreground, fontFamily: "Inter_700Bold", marginBottom: 12, paddingHorizontal: 20 },
    historyCard: {
      width: 180,
      backgroundColor: colors.card,
      borderRadius: 14,
      overflow: "hidden",
      marginRight: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    historyThumb: { width: "100%", height: 110 },
    historyCardBody: { padding: 10 },
    historyCardStyle: { fontSize: 12, fontWeight: "600", color: colors.primary, fontFamily: "Inter_600SemiBold" },
    historyCardText: { fontSize: 11, color: colors.mutedForeground, marginTop: 3, fontFamily: "Inter_400Regular" },
    emptyHistory: { paddingHorizontal: 20, paddingBottom: 20 },
    emptyHistoryText: { fontSize: 14, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
  });

  const EXAMPLE_EN = "Day 1: PEK → SFO\nDay 2: Golden Gate Bridge, Pier 39, Lombard Street\nDay 3: Muir Woods, Point Reyes\nStay: Marriott Union Square";
  const EXAMPLE_ZH = "黄石国家公园\n周四 4/30: SFO - BZN，住宿Mammoth\n周五 5/1：北线：Mammoth、Lamar Valley\n周六 5/2: Grand Prismatic、Old Faithful\n周日 5/3：回程";

  return (
    <KeyboardAvoidingView style={s.container} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={s.header}>
        <View>
          <Text style={s.headerTitle} testID="text-app-title">
            {isChinese ? "旅行地图生成器" : "Travel Map Maker"}
          </Text>
          <Text style={s.headerSubtitle}>
            {isChinese ? "输入行程，生成精美插画地图" : "Describe your trip, get an illustrated map"}
          </Text>
        </View>
        <TouchableOpacity
          style={s.langBtn}
          onPress={toggleLanguage}
          testID="toggle-language"
          activeOpacity={0.7}
        >
          <Text style={s.langBtnText}>{isChinese ? "EN" : "中文"}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Itinerary Input */}
        <View style={s.section}>
          <Text style={s.label}>{isChinese ? "行程内容" : "Your Itinerary"}</Text>
          <View style={{ position: "relative" }}>
            <TextInput
              style={[s.textarea, { paddingRight: 40 }]}
              multiline
              numberOfLines={6}
              value={itinerary}
              onChangeText={setItinerary}
              placeholder={isChinese ? EXAMPLE_ZH : EXAMPLE_EN}
              placeholderTextColor={colors.mutedForeground}
              testID="textarea-itinerary"
            />
            {itinerary.length > 0 && (
              <TouchableOpacity
                onPress={() => setItinerary("")}
                accessibilityLabel={isChinese ? "清空行程" : "Clear itinerary"}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={{
                  position: "absolute",
                  top: 8,
                  right: 8,
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: "rgba(0,0,0,0.06)",
                }}
                testID="button-clear-itinerary"
              >
                <Text style={{ fontSize: 16, color: colors.mutedForeground, lineHeight: 18 }}>✕</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Style Selector */}
        <View style={{ marginBottom: 16 }}>
          <Text style={[s.label, { paddingHorizontal: 20 }]}>{isChinese ? "插画风格" : "Illustration Style"}</Text>
          {stylesLoading ? (
            <ActivityIndicator style={{ margin: 16 }} color={colors.primary} />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20 }}>
              {styles_data.map((style) => {
                const selected = selectedStyleId === style.id;
                return (
                  <TouchableOpacity
                    key={style.id}
                    style={[s.stylePill, selected && s.stylePillSelected]}
                    onPress={() => {
                      setSelectedStyleId(style.id);
                      Haptics.selectionAsync();
                    }}
                    testID={`style-card-${style.id}`}
                    activeOpacity={0.8}
                  >
                    <Text style={{ fontSize: 18 }}>{style.previewEmoji}</Text>
                    <Text style={[s.stylePillText, selected && s.stylePillTextSelected]}>
                      {(isChinese ? style.translations?.zh?.name : style.translations?.en?.name) ?? style.translations?.en?.name ?? style.id}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* Image Size */}
        <View style={s.section}>
          <Text style={s.label}>{isChinese ? "图像尺寸" : "Image Size"}</Text>
          <View style={s.sizeRow}>
            {IMAGE_SIZES.map((size) => {
              const selected = selectedSize === size.id;
              return (
                <TouchableOpacity
                  key={size.id}
                  style={[s.sizeBtn, selected && s.sizeBtnSelected]}
                  onPress={() => {
                    setSelectedSize(size.id);
                    Haptics.selectionAsync();
                  }}
                  testID={`toggle-image-size-${size.id}`}
                  activeOpacity={0.8}
                >
                  <Text style={[s.sizeBtnText, selected && s.sizeBtnTextSelected]}>
                    {isChinese ? size.labelCn : size.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Result Image */}
        {resultImage && (
          <View style={s.resultCard}>
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => {
                Haptics.selectionAsync();
                setFullScreenVisible(true);
              }}
            >
              <Image
                source={{ uri: `data:image/png;base64,${resultImage.base64}` }}
                style={s.resultImage}
                resizeMode="cover"
                testID="img-result"
              />
              {/* Tap-to-expand hint */}
              <View style={{
                position: "absolute", bottom: 8, right: 8,
                backgroundColor: "rgba(0,0,0,0.45)", borderRadius: 8,
                padding: 5,
              }}>
                <Feather name="maximize-2" size={14} color="#fff" />
              </View>
            </TouchableOpacity>
            <View style={s.resultFooter}>
              <Text style={s.resultStyle}>
                {resultImage.title ? `${resultImage.styleName} · ${resultImage.title}` : resultImage.styleName}
              </Text>
              <TouchableOpacity
                style={s.downloadBtn}
                onPress={() => handleDownload()}
                testID="button-download"
                activeOpacity={0.8}
              >
                <Feather name="download" size={14} color={colors.foreground} />
                <Text style={s.downloadBtnText}>{isChinese ? "保存" : "Save"}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* History */}
        {history.length > 0 && (
          <View style={{ marginBottom: Platform.OS === "web" ? 34 : 0 }}>
            <Text style={s.historyTitle}>{isChinese ? "历史记录" : "Recent Maps"}</Text>
            <FlatList
              horizontal
              data={history}
              keyExtractor={(item) => item.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 4 }}
              scrollEnabled={history.length > 2}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={s.historyCard}
                  activeOpacity={0.8}
                  onPress={() => {
                    const style = styles_data.find((s) => s.id === item.styleId);
                    setResultImage({
                      base64: item.imageBase64,
                      id: item.id,
                      styleName: (isChinese ? style?.translations?.zh?.name : style?.translations?.en?.name) ?? item.styleName,
                      title: item.title ?? null,
                      prompt: item.prompt,
                    });
                    Haptics.selectionAsync();
                  }}
                >
                  <Image
                    source={{ uri: `data:image/png;base64,${item.imageBase64}` }}
                    style={s.historyThumb}
                    resizeMode="cover"
                  />
                  <View style={s.historyCardBody}>
                    {(() => {
                      const style = styles_data.find((s) => s.id === item.styleId);
                      const localizedName =
                        (isChinese ? style?.translations?.zh?.name : style?.translations?.en?.name) ?? item.styleName;
                      const heading = item.title ? `${localizedName} · ${item.title}` : localizedName;
                      return (
                        <>
                          <Text style={s.historyCardStyle} numberOfLines={1}>{heading}</Text>
                          <Text style={s.historyCardText} numberOfLines={2}>{item.itinerary}</Text>
                        </>
                      );
                    })()}
                  </View>
                </TouchableOpacity>
              )}
            />
          </View>
        )}

        {/* Spacer so last item isn't behind the generate button + tab bar */}
        <View style={{ height: 80 + tabBarHeight }} />
      </ScrollView>

      {/* Generate Button — sits above the tab bar */}
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: tabBarHeight,
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: 12,
          backgroundColor: colors.background,
          borderTopWidth: 1,
          borderTopColor: colors.border,
        }}
      >
        <TouchableOpacity
          style={[s.generateBtn, isGenerating && s.generateBtnDisabled]}
          onPress={handleGenerate}
          disabled={isGenerating}
          testID="button-generate"
          activeOpacity={0.85}
        >
          {isGenerating ? (
            <>
              <ActivityIndicator color="#fff" size="small" />
              <Text style={s.loadingMsg}>
                {isChinese ? LOADING_MESSAGES_ZH[loadingMsgIdx] : LOADING_MESSAGES_EN[loadingMsgIdx]}
              </Text>
            </>
          ) : (
            <>
              <Feather name="map" size={20} color="#fff" />
              <Text style={s.generateBtnText}>{isChinese ? "生成地图" : "Generate Map"}</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Full-Screen Image Viewer */}
      <Modal
        visible={fullScreenVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setFullScreenVisible(false)}
      >
        <View style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.96)",
          justifyContent: "center",
          alignItems: "center",
        }}>
          <StatusBar hidden />

          {/* Close button */}
          <TouchableOpacity
            onPress={() => {
              setFullScreenVisible(false);
              Haptics.selectionAsync();
            }}
            style={{
              position: "absolute",
              top: insets.top + (Platform.OS === "web" ? 67 : 16),
              left: 20,
              zIndex: 10,
              backgroundColor: "rgba(255,255,255,0.15)",
              borderRadius: 20,
              padding: 10,
            }}
            activeOpacity={0.8}
          >
            <Feather name="x" size={22} color="#fff" />
          </TouchableOpacity>

          {/* Download button */}
          <TouchableOpacity
            onPress={() => handleDownload()}
            style={{
              position: "absolute",
              top: insets.top + (Platform.OS === "web" ? 67 : 16),
              right: 20,
              zIndex: 10,
              backgroundColor: "rgba(255,255,255,0.15)",
              borderRadius: 20,
              paddingHorizontal: 16,
              paddingVertical: 10,
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
            }}
            activeOpacity={0.8}
          >
            <Feather name="download" size={18} color="#fff" />
            <Text style={{ color: "#fff", fontSize: 14, fontWeight: "600", fontFamily: "Inter_600SemiBold" }}>
              {isChinese ? "保存" : "Save"}
            </Text>
          </TouchableOpacity>

          {/* Style label */}
          {resultImage && (
            <Text style={{
              position: "absolute",
              top: insets.top + (Platform.OS === "web" ? 67 : 16) + 8,
              alignSelf: "center",
              color: "rgba(255,255,255,0.7)",
              fontSize: 13,
              fontFamily: "Inter_400Regular",
            }}>
              {resultImage.styleName}
            </Text>
          )}

          {/* Full image */}
          {resultImage && (
            <Image
              source={{ uri: `data:image/png;base64,${resultImage.base64}` }}
              style={{
                width: SCREEN_WIDTH - 0,
                height: undefined,
                aspectRatio: (() => {
                  const [w, h] = (resultImage.id ? "1536x1024" : "1024x1024").split("x").map(Number);
                  return w / h;
                })(),
                maxHeight: Dimensions.get("window").height * 0.8,
              }}
              resizeMode="contain"
            />
          )}

          {/* Tap anywhere to close hint */}
          <TouchableOpacity
            style={{ position: "absolute", bottom: 40 + insets.bottom, alignSelf: "center" }}
            onPress={() => setFullScreenVisible(false)}
            activeOpacity={0.7}
          >
            <Text style={{ color: "rgba(255,255,255,0.4)", fontSize: 12, fontFamily: "Inter_400Regular" }}>
              {isChinese ? "点击任意处关闭" : "Tap to close"}
            </Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}
