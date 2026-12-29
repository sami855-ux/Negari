import { useEffect, useRef, useState } from "react"
import { Linking, StyleSheet } from "react-native"
import { WebView } from "react-native-webview"
import { hear, type MapProps, stateOf } from "./state"
import { mapPage } from "./page.generated"

export const Map = (props: MapProps) => {
  const view = useRef<WebView<object>>(null)
  const [isReady, setIsReady] = useState(false)
  const state = JSON.stringify(stateOf(props))
  useEffect(() => {
    if (isReady) view.current?.injectJavaScript(`window.update(${state});true`)
  }, [isReady, state])
  return (
    <WebView<object>
      ref={view}
      source={{ html: mapPage, baseUrl: "https://negari.app" }}
      originWhitelist={["https://*", "about:blank"]}
      onMessage={({ nativeEvent }) => hear(nativeEvent.data, props, () => setIsReady(true))}
      onShouldStartLoadWithRequest={({ url }) => {
        if (url.startsWith("https://negari.app") || url.startsWith("about:") || url.startsWith("data:")) return true
        Linking.openURL(url).catch(() => {})
        return false
      }}
      onContentProcessDidTerminate={() => view.current?.reload()}
      onRenderProcessGone={() => view.current?.reload()}
      applicationNameForUserAgent="Negari/2.0"
      scrollEnabled={false}
      overScrollMode="never"
      nestedScrollEnabled
      setSupportMultipleWindows={false}
      style={styles.map}
    />
  )
}

const styles = StyleSheet.create({ map: { flex: 1, backgroundColor: "#eceff0" } })
