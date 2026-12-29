import { useEffect, useEffectEvent } from "react"
import { BackHandler, Platform } from "react-native"

/** Android's own back button does the same as the one on the screen. */
export const useBack = (onBack: () => void) => {
  const run = useEffectEvent(() => {
    onBack()
    return true
  })
  useEffect(() => {
    if (Platform.OS !== "android") return
    const watcher = BackHandler.addEventListener("hardwareBackPress", () => run())
    return () => watcher.remove()
  }, [])
}
