import { MapPinOff } from "lucide-react-native"
import { useEffect, useRef, useState } from "react"
import { Linking, StyleSheet } from "react-native"
import { WebView } from "react-native-webview"
import { useText } from "@/lib/i18n"
import { colors } from "@/lib/theme"
import { Press } from "../press"
import { Text } from "../text"
import { mapPage } from "./page.generated"
import { hear, type MapProps, stateOf } from "./state"

const TRIES = 3

export const Map = (props: MapProps) => {
  const { t } = useText()
  const view = useRef<WebView<object>>(null)
  const [isReady, setIsReady] = useState(false)
  const [stops, setStops] = useState(0)
  const state = JSON.stringify(stateOf(props))
  useEffect(() => {
    if (isReady) view.current?.injectJavaScript(`window.update(${state});true`)
  }, [isReady, state])

  // A phone that runs out of memory stops the page. It can't be used any more, so a new one takes its place.
  const startAgain = () => {
    setIsReady(false)
    setStops(stops + 1)
  }

  if (stops > TRIES) {
    return (
      <Press onPress={() => setStops(0)} style={[styles.map, styles.gone]}>
        <MapPinOff size={22} color={colors.muted} />
        <Text look="small" color={colors.muted} center>
          {t("map.gone")}
        </Text>
      </Press>
    )
  }
  return (
    <WebView<object>
      key={stops}
      ref={view}
      source={{ html: mapPage, baseUrl: "https://negari.app" }}
      originWhitelist={["https://*", "about:blank"]}
      onMessage={({ nativeEvent }) => hear(nativeEvent.data, props, () => setIsReady(true))}
      onShouldStartLoadWithRequest={({ url }) => {
        if (url.startsWith("https://negari.app") || url.startsWith("about:") || url.startsWith("data:")) return true
        Linking.openURL(url).catch(() => {})
        return false
      }}
      onContentProcessDidTerminate={startAgain}
      onRenderProcessGone={startAgain}
      applicationNameForUserAgent="Negari/2.0"
      scrollEnabled={false}
      overScrollMode="never"
      nestedScrollEnabled
      setSupportMultipleWindows={false}
      style={styles.map}
    />
  )
}

const styles = StyleSheet.create({
  map: { flex: 1, backgroundColor: "#eceff0" },
  gone: { alignItems: "center", justifyContent: "center", gap: 8, padding: 24 },
})
