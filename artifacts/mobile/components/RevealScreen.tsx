import React, { useEffect, useRef } from "react";
import {
  Animated,
  Dimensions,
  Easing,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { Feather } from "@expo/vector-icons";

// Mobile equivalent of the web RevealScreen — a cinematic post-generation
// "ta-da" moment. Tries to feel iOS-26 native: BlurView material backdrop,
// soft spring scale-in on the image, glassy capsule action buttons.

export type RevealLabels = {
  hero1: string;
  hero2: string;
  share: string;
  save: string;
  done: string;
};

export function RevealScreen({
  visible,
  imageBase64,
  labels,
  onShare,
  onSave,
  onDismiss,
}: {
  visible: boolean;
  imageBase64: string | null;
  labels: RevealLabels;
  onShare: () => void;
  onSave: () => void;
  onDismiss: () => void;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.92)).current;
  const ctaOpacity = useRef(new Animated.Value(0)).current;
  const ctaTranslate = useRef(new Animated.Value(24)).current;

  useEffect(() => {
    if (visible) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      opacity.setValue(0);
      scale.setValue(0.92);
      ctaOpacity.setValue(0);
      ctaTranslate.setValue(24);
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 520,
          easing: Easing.bezier(0.22, 1, 0.36, 1),
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 1,
          duration: 600,
          easing: Easing.bezier(0.22, 1, 0.36, 1),
          useNativeDriver: true,
        }),
      ]).start(() => {
        Animated.parallel([
          Animated.timing(ctaOpacity, {
            toValue: 1,
            duration: 320,
            useNativeDriver: true,
          }),
          Animated.spring(ctaTranslate, {
            toValue: 0,
            damping: 14,
            stiffness: 120,
            mass: 0.8,
            useNativeDriver: true,
          }),
        ]).start();
      });
    }
  }, [visible, opacity, scale, ctaOpacity, ctaTranslate]);

  if (!imageBase64) return null;

  const screenWidth = Dimensions.get("window").width;
  const maxImageWidth = Math.min(screenWidth - 48, 420);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      {/* Dim backdrop with native blur on iOS */}
      <Pressable style={StyleSheet.absoluteFill} onPress={onDismiss}>
        {Platform.OS === "ios" ? (
          <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill} />
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(11,11,15,0.92)" }]} />
        )}
        {/* Subtle radial-ish gradient overlay using two stacked translucent layers */}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(11,11,15,0.55)" }]} />
      </Pressable>

      <View style={s.center} pointerEvents="box-none">
        <Animated.View
          style={{
            opacity,
            transform: [{ scale }],
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 18 },
            shadowOpacity: 0.45,
            shadowRadius: 30,
          }}
        >
          <Image
            source={{ uri: `data:image/png;base64,${imageBase64}` }}
            style={{
              width: maxImageWidth,
              height: maxImageWidth,
              borderRadius: 22,
            }}
            contentFit="contain"
            transition={0}
          />
        </Animated.View>

        <Animated.View
          style={{
            marginTop: 28,
            opacity: ctaOpacity,
            transform: [{ translateY: ctaTranslate }],
            alignItems: "center",
          }}
          pointerEvents="box-none"
        >
          <Text style={s.hero1}>{labels.hero1}</Text>
          <Text style={s.hero2}>{labels.hero2}</Text>
          <View style={s.actionsRow}>
            <GlassyButton
              icon="share"
              symbol="square.and.arrow.up"
              label={labels.share}
              onPress={onShare}
              primary
            />
            <GlassyButton
              icon="download"
              symbol="arrow.down.to.line"
              label={labels.save}
              onPress={onSave}
            />
          </View>
          <Pressable
            onPress={onDismiss}
            style={({ pressed }) => [s.dismiss, pressed && { opacity: 0.5 }]}
            hitSlop={12}
          >
            <Text style={s.dismissText}>{labels.done}</Text>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

function GlassyButton({
  icon,
  symbol,
  label,
  onPress,
  primary,
}: {
  icon: keyof typeof Feather.glyphMap;
  symbol: string;
  label: string;
  onPress: () => void;
  primary?: boolean;
}) {
  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [
        s.glassBtn,
        primary && s.glassBtnPrimary,
        pressed && { opacity: 0.75, transform: [{ scale: 0.97 }] },
      ]}
    >
      {Platform.OS === "ios" && !primary ? (
        <BlurView intensity={60} tint="light" style={StyleSheet.absoluteFill} />
      ) : null}
      {Platform.OS === "ios" ? (
        <SymbolView
          name={symbol as never}
          tintColor={primary ? "#fff" : "#1a1a2e"}
          size={18}
          weight="semibold"
        />
      ) : (
        <Feather name={icon} size={17} color={primary ? "#fff" : "#1a1a2e"} />
      )}
      <Text style={[s.glassBtnText, primary && s.glassBtnTextPrimary]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 20 },
  hero1: {
    color: "rgba(255,255,255,0.95)",
    fontSize: 22,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
    textAlign: "center",
  },
  hero2: {
    color: "rgba(255,255,255,0.65)",
    fontSize: 14,
    marginTop: 4,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  actionsRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 22,
  },
  glassBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.85)",
    overflow: "hidden",
  },
  glassBtnPrimary: { backgroundColor: "#e07b39" },
  glassBtnText: { fontSize: 15, fontWeight: "700", color: "#1a1a2e", fontFamily: "Inter_700Bold" },
  glassBtnTextPrimary: { color: "#fff" },
  dismiss: { marginTop: 18, paddingVertical: 8 },
  dismissText: {
    color: "rgba(255,255,255,0.55)",
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
});
