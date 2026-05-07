import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { LanguageProvider } from "@/context/LanguageContext";
import { setBaseUrl, setSessionIdGetter } from "@workspace/api-client-react";

setBaseUrl(`https://${process.env.EXPO_PUBLIC_DOMAIN}`);

// Anonymous per-device session id. Persisted in AsyncStorage so the user's
// generation history survives app restarts. Mobile can't rely on cookies
// against the api-server, so we forward the id explicitly via the
// X-Session-Id header (see setSessionIdGetter).
const SESSION_STORAGE_KEY = "jourika.sessionId";
let _cachedSessionId: string | null = null;
let _sessionIdPromise: Promise<string> | null = null;

async function resolveSessionId(): Promise<string> {
  if (_cachedSessionId) return _cachedSessionId;
  if (_sessionIdPromise) return _sessionIdPromise;
  _sessionIdPromise = (async () => {
    try {
      const existing = await AsyncStorage.getItem(SESSION_STORAGE_KEY);
      if (existing && /^[A-Za-z0-9_-]{16,128}$/.test(existing)) {
        _cachedSessionId = existing;
        return existing;
      }
    } catch {
      /* fall through and mint a fresh id */
    }
    // Anonymous opaque id — not security-sensitive, just needs to be
    // unique per device. Math.random is sufficient and avoids adding an
    // expo-crypto dependency.
    const rand = () => Math.random().toString(36).slice(2, 12);
    const fresh = `${Date.now().toString(36)}-${rand()}-${rand()}-${rand()}`;
    try {
      await AsyncStorage.setItem(SESSION_STORAGE_KEY, fresh);
    } catch {
      /* persisting is best-effort; the in-memory cache still keeps the
         session stable for the lifetime of this app process */
    }
    _cachedSessionId = fresh;
    return fresh;
  })();
  return _sessionIdPromise;
}

setSessionIdGetter(() => resolveSessionId());

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function RootLayoutNav() {
  return (
    <Stack screenOptions={{ headerBackTitle: "Back" }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <LanguageProvider>
            <GestureHandlerRootView>
              <KeyboardProvider>
                <RootLayoutNav />
              </KeyboardProvider>
            </GestureHandlerRootView>
          </LanguageProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
