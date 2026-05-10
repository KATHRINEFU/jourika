import React, { useEffect, useRef, useState } from "react";
import {
  ActionSheetIOS,
  Alert,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { BlurView } from "expo-blur";
import * as FileSystem from "expo-file-system/legacy";
import * as Haptics from "expo-haptics";
import * as Linking from "expo-linking";
import * as MediaLibrary from "expo-media-library";
import * as Sharing from "expo-sharing";
import { SymbolView } from "expo-symbols";
import { Feather } from "@expo/vector-icons";

// Mobile journey actions — share + actions menus rendered as native
// iOS ActionSheetIOS on iOS (truly native iOS-26-feeling UI) and as a
// Bottom-sheet style Alert on Android. Mirrors the web journey-actions
// surface (Share / Rename / Reuse / Delete) but uses native primitives.

export type ShareLabels = {
  share: string;
  shareToX: string;
  shareToThreads: string;
  shareToWeChat: string;
  shareImage: string;
  saveToPhotos: string;
  cancel: string;
  saved: string;
  saveFailed: string;
  shareFailed: string;
};

export type ActionLabels = {
  actions: string;
  rename: string;
  reuse: string;
  delete: string;
  cancel: string;
  deleteConfirmTitle: string;
  deleteConfirmBody: string;
  renameTitle: string;
  renamePlaceholder: string;
  renameSave: string;
};

function buildShareUrl(id: string): string {
  // Mirror what the web client does: point at our public share landing
  // page so X / Threads can render the og:image card.
  const domain = process.env["EXPO_PUBLIC_DOMAIN"];
  const base = domain ? `https://${domain}` : "";
  return `${base}/api/share/${id}`;
}

async function writePngToCache(base64: string, id: string): Promise<string> {
  const filename = `journey-${id}.png`;
  const fileUri = `${FileSystem.cacheDirectory ?? FileSystem.documentDirectory ?? ""}${filename}`;
  await FileSystem.writeAsStringAsync(fileUri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return fileUri;
}

async function openExternalIntent(text: string, shareUrl: string, platform: "x" | "threads") {
  // X / Threads on iOS register https intent handlers, so opening
  // the web compose URL via Linking either deep-links into the
  // installed app or falls back to the in-app browser. The og:image on
  // the shareUrl handles image rendering inside the eventual post.
  const base =
    platform === "x"
      ? "https://x.com/intent/post"
      : "https://www.threads.net/intent/post";
  const url = `${base}?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl)}`;
  await Linking.openURL(url);
}

async function shareImageNatively(base64: string, id: string, dialogTitle: string) {
  const fileUri = await writePngToCache(base64, id);
  const isAvailable = await Sharing.isAvailableAsync();
  if (!isAvailable) throw new Error("sharing_unavailable");
  await Sharing.shareAsync(fileUri, {
    mimeType: "image/png",
    UTI: "public.png",
    dialogTitle,
  });
}

async function saveToPhotos(base64: string, id: string) {
  const fileUri = await writePngToCache(base64, id);
  const perm = await MediaLibrary.requestPermissionsAsync();
  if (!perm.granted) throw new Error("permission_denied");
  await MediaLibrary.saveToLibraryAsync(fileUri);
}

export function openShareSheet(opts: {
  imageBase64: string;
  id: string;
  shareText: string;
  labels: ShareLabels;
  onToast: (msg: { title: string; body?: string }) => void;
}) {
  const { imageBase64, id, shareText, labels, onToast } = opts;
  const shareUrl = buildShareUrl(id);

  const run = async (choice: "x" | "threads" | "wechat" | "image" | "save") => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      if (choice === "x") {
        await openExternalIntent(shareText, shareUrl, "x");
      } else if (choice === "threads") {
        await openExternalIntent(shareText, shareUrl, "threads");
      } else if (choice === "wechat") {
        // WeChat doesn't expose a stable web/intent URL for arbitrary
        // posts and integrating their SDK requires a registered AppID.
        // The pragmatic mobile path: hand the PNG to the OS share sheet
        // so the user picks WeChat (or "Send to WeChat" on iOS) — that
        // routes the image straight into a chat / Moments composer.
        await shareImageNatively(imageBase64, id, labels.shareToWeChat);
      } else if (choice === "image") {
        await shareImageNatively(imageBase64, id, labels.share);
      } else {
        await saveToPhotos(imageBase64, id);
        onToast({ title: labels.saved });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      onToast({
        title: choice === "save" ? labels.saveFailed : labels.shareFailed,
        body: msg,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    }
  };

  if (Platform.OS === "ios") {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: labels.share,
        options: [
          labels.shareToX,
          labels.shareToThreads,
          labels.shareToWeChat,
          labels.shareImage,
          labels.saveToPhotos,
          labels.cancel,
        ],
        cancelButtonIndex: 5,
      },
      (idx) => {
        if (idx === 0) void run("x");
        else if (idx === 1) void run("threads");
        else if (idx === 2) void run("wechat");
        else if (idx === 3) void run("image");
        else if (idx === 4) void run("save");
      },
    );
  } else {
    // Android: use a multi-button Alert. Less polished than a true
    // BottomSheet but avoids pulling in another dep.
    Alert.alert(labels.share, undefined, [
      { text: labels.shareToX, onPress: () => void run("x") },
      { text: labels.shareToThreads, onPress: () => void run("threads") },
      { text: labels.shareToWeChat, onPress: () => void run("wechat") },
      { text: labels.shareImage, onPress: () => void run("image") },
      { text: labels.saveToPhotos, onPress: () => void run("save") },
      { text: labels.cancel, style: "cancel" },
    ]);
  }
}

export function openActionsSheet(opts: {
  labels: ActionLabels;
  onRename: () => void;
  onReuse: () => void;
  onDelete: () => void;
}) {
  const { labels, onRename, onReuse, onDelete } = opts;

  const confirmDelete = () => {
    Alert.alert(labels.deleteConfirmTitle, labels.deleteConfirmBody, [
      { text: labels.cancel, style: "cancel" },
      {
        text: labels.delete,
        style: "destructive",
        onPress: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
          onDelete();
        },
      },
    ]);
  };

  if (Platform.OS === "ios") {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: labels.actions,
        options: [labels.rename, labels.reuse, labels.delete, labels.cancel],
        destructiveButtonIndex: 2,
        cancelButtonIndex: 3,
      },
      (idx) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        if (idx === 0) onRename();
        else if (idx === 1) onReuse();
        else if (idx === 2) confirmDelete();
      },
    );
  } else {
    Alert.alert(labels.actions, undefined, [
      { text: labels.rename, onPress: onRename },
      { text: labels.reuse, onPress: onReuse },
      { text: labels.delete, style: "destructive", onPress: confirmDelete },
      { text: labels.cancel, style: "cancel" },
    ]);
  }
}

// Inline rename modal — Alert.prompt is iOS-only and Android needs a
// real input, so we render a small custom modal that works on both.
export function RenameModal({
  visible,
  initialValue,
  labels,
  onCancel,
  onSave,
}: {
  visible: boolean;
  initialValue: string;
  labels: ActionLabels;
  onCancel: () => void;
  onSave: (value: string) => void;
}) {
  const [value, setValue] = useState(initialValue);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (visible) {
      setValue(initialValue);
      // Defer to let the modal mount before focusing.
      const t = setTimeout(() => inputRef.current?.focus(), 120);
      return () => clearTimeout(t);
    }
  }, [visible, initialValue]);

  const trimmed = value.trim();
  const canSave = trimmed.length > 0 && trimmed.length <= 120;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <Pressable style={modalStyles.backdrop} onPress={onCancel}>
        <BlurView
          intensity={Platform.OS === "ios" ? 60 : 0}
          tint="dark"
          style={StyleSheet.absoluteFill}
        />
      </Pressable>
      <View style={modalStyles.centered} pointerEvents="box-none">
        <View style={modalStyles.card}>
          <Text style={modalStyles.title}>{labels.renameTitle}</Text>
          <TextInput
            ref={inputRef}
            value={value}
            onChangeText={setValue}
            placeholder={labels.renamePlaceholder}
            placeholderTextColor="#9a948c"
            maxLength={120}
            style={modalStyles.input}
            returnKeyType="done"
            onSubmitEditing={() => canSave && onSave(trimmed)}
          />
          <View style={modalStyles.row}>
            <Pressable
              style={({ pressed }) => [modalStyles.btn, pressed && { opacity: 0.6 }]}
              onPress={onCancel}
            >
              <Text style={modalStyles.btnText}>{labels.cancel}</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                modalStyles.btn,
                modalStyles.btnPrimary,
                !canSave && { opacity: 0.4 },
                pressed && canSave && { opacity: 0.7 },
              ]}
              disabled={!canSave}
              onPress={() => onSave(trimmed)}
            >
              <Text style={[modalStyles.btnText, modalStyles.btnPrimaryText]}>
                {labels.renameSave}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const modalStyles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.45)" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
  card: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 18,
  },
  title: { fontSize: 17, fontWeight: "700", color: "#1a1a2e", marginBottom: 12 },
  input: {
    backgroundColor: "#f0ebe3",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: "#1a1a2e",
    marginBottom: 14,
  },
  row: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
  btn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  btnText: { fontSize: 15, fontWeight: "600", color: "#1a1a2e" },
  btnPrimary: { backgroundColor: "#e07b39" },
  btnPrimaryText: { color: "#fff" },
});

// Floating circular icon button — used for the per-image Share / "..."
// triggers. On iOS we render a BlurView background for a glassy iOS-26
// look; elsewhere a translucent solid for legibility.
export function ActionIconButton({
  icon,
  symbol,
  onPress,
  testID,
  accessibilityLabel,
}: {
  icon: keyof typeof Feather.glyphMap;
  symbol?: string;
  onPress: () => void;
  testID?: string;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [iconBtnStyles.btn, pressed && { opacity: 0.7, transform: [{ scale: 0.96 }] }]}
      hitSlop={6}
    >
      {Platform.OS === "ios" ? (
        <BlurView intensity={50} tint="dark" style={iconBtnStyles.bg} />
      ) : (
        <View style={[iconBtnStyles.bg, { backgroundColor: "rgba(20,20,30,0.65)" }]} />
      )}
      {Platform.OS === "ios" && symbol ? (
        <SymbolView name={symbol as never} tintColor="#fff" size={16} weight="semibold" />
      ) : (
        <Feather name={icon} size={15} color="#fff" />
      )}
    </Pressable>
  );
}

const iconBtnStyles = StyleSheet.create({
  btn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  bg: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 16,
  },
});
