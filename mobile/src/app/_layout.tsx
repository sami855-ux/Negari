import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular"
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium"
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold"
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister"
import { QueryClient, focusManager } from "@tanstack/react-query"
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client"
import { useFonts } from "expo-font"
import { type ErrorBoundaryProps, Stack } from "expo-router"
import * as SplashScreen from "expo-splash-screen"
import { StatusBar } from "expo-status-bar"
import { TriangleAlert } from "lucide-react-native"
import { useEffect, useState } from "react"
import { AppState, StyleSheet, View } from "react-native"
import { GestureHandlerRootView } from "react-native-gesture-handler"
import { KeyboardProvider } from "react-native-keyboard-controller"
import { Empty } from "@/components/bits"
import { Button } from "@/components/button"
import { Toasts } from "@/components/toast"
import { ApiError } from "@/lib/api"
import { loadLocale, useText } from "@/lib/i18n"
import { LiveProvider } from "@/lib/live"
import { watchNetwork } from "@/lib/network"
import { usePushTaps } from "@/lib/push-taps"
import { SessionProvider, useSession } from "@/lib/session"
import { colors } from "@/lib/theme"

const WEEK = 7 * 86_400_000

SplashScreen.preventAutoHideAsync().catch(() => {})
watchNetwork()
AppState.addEventListener("change", (state) => focusManager.setFocused(state === "active"))

const client = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      gcTime: WEEK,
      networkMode: "offlineFirst",
      retry: (count, error) => count < 2 && (!(error instanceof ApiError) || error.status >= 500),
    },
    mutations: { networkMode: "always" },
  },
})
// What was on the screen last stays there without a connection.
const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: "negari.cache", throttleTime: 1500 })

export const ErrorBoundary = ({ retry }: ErrorBoundaryProps) => {
  const { t } = useText()
  return (
    <View style={styles.crash}>
      <Empty icon={TriangleAlert} title={t("error.crash")}>
        {t("error.crashHint")}
      </Empty>
      <Button look="plain" onPress={retry}>
        {t("retry")}
      </Button>
    </View>
  )
}

const Pages = () => {
  const { me, isReady } = useSession()
  usePushTaps()
  useEffect(() => {
    if (isReady) SplashScreen.hideAsync().catch(() => {})
  }, [isReady])
  if (!isReady) return null
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper }, animation: "ios_from_right" }}>
      <Stack.Protected guard={!me}>
        <Stack.Screen name="(auth)" options={{ animation: "fade" }} />
      </Stack.Protected>
      <Stack.Protected guard={Boolean(me)}>
        <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
        <Stack.Screen name="reports" />
        <Stack.Screen name="report/new" options={{ animation: "slide_from_bottom", gestureEnabled: false }} />
        <Stack.Screen name="report/[id]/index" />
        <Stack.Screen name="report/[id]/comments" />
        <Stack.Screen name="report/[id]/[action]" options={{ animation: "slide_from_bottom" }} />
        <Stack.Screen name="chat/new" options={{ animation: "slide_from_bottom" }} />
        <Stack.Screen name="chat/[id]" />
        <Stack.Screen name="outbox" />
        <Stack.Screen name="account" />
        <Stack.Screen name="help" />
      </Stack.Protected>
    </Stack>
  )
}

export default function RootLayout() {
  const [hasFonts, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold })
  const [hasLocale, setHasLocale] = useState(false)
  useEffect(() => {
    loadLocale().finally(() => setHasLocale(true))
  }, [])
  if ((!hasFonts && !fontError) || !hasLocale) return null
  return (
    <GestureHandlerRootView style={styles.root}>
      <KeyboardProvider>
        <PersistQueryClientProvider client={client} persistOptions={{ persister, maxAge: WEEK, buster: "2" }}>
          <SessionProvider>
            <LiveProvider>
              <StatusBar style="dark" />
              <Pages />
              <Toasts />
            </LiveProvider>
          </SessionProvider>
        </PersistQueryClientProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  crash: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: colors.paper },
})
