import { router } from "expo-router"
import type { BottomTabBarProps } from "expo-router/js-tabs"
import { Camera, House, Inbox, ListTodo, type LucideIcon, Map, UserRound } from "@/components/icons"
import { useEffect, useState } from "react"
import { Pressable, StyleSheet, View } from "react-native"
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { type Key, useText } from "@/lib/i18n"
import { useMe, useTone } from "@/lib/session"
import { colors, float } from "@/lib/theme"
import { useUnread } from "@/lib/unread"
import { Badge } from "./bits"
import { Press } from "./press"
import { Text } from "./text"

const HEIGHT = 66
const EDGE = 6

/** How much room a page leaves at its end, so the dock hides nothing. */
export const useDock = () => Math.max(useSafeAreaInsets().bottom, 12) + HEIGHT + 24

const TABS: Record<string, { icon: LucideIcon; name: Key }> = {
  map: { icon: Map, name: "tab.map" },
  inbox: { icon: Inbox, name: "tab.inbox" },
  profile: { icon: UserRound, name: "tab.profile" },
}

export const Dock = ({ state, navigateToTab }: BottomTabBarProps) => {
  const { t } = useText()
  const { role } = useMe()
  const tone = useTone()
  const { bottom } = useSafeAreaInsets()
  const { total } = useUnread()
  const [width, setWidth] = useState(0)
  const each = (width - EDGE * 2) / state.routes.length
  const slide = useSharedValue(state.index)
  useEffect(() => {
    slide.set(withTiming(state.index, { duration: 190, easing: Easing.out(Easing.cubic) }))
  }, [slide, state.index])
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: slide.get() * each }] }))
  const home: { icon: LucideIcon; name: Key } =
    role === "CITIZEN" ? { icon: House, name: "tab.home" } : { icon: ListTodo, name: role === "WORKER" ? "tab.tasks" : "tab.reports" }

  return (
    <View style={[styles.place, { bottom: Math.max(bottom, 12) }]} pointerEvents="box-none">
      <View style={styles.dock} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
        {width > 0 && <Animated.View style={[styles.spot, { width: each, backgroundColor: tone.soft }, moved]} />}
        {state.routes.map((route, index) => {
          const { icon: Icon, name } = route.name === "index" ? home : TABS[route.name]
          const isOn = state.index === index
          const color = isOn ? tone.base : colors.muted
          return (
            <Pressable
              key={route.key}
              onPress={() => navigateToTab(route.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isOn }}
              accessibilityLabel={t(name)}
              style={styles.tab}
            >
              <View>
                <Icon size={22} color={color} strokeWidth={isOn ? 2.4 : 2} />
                {route.name === "inbox" && total > 0 && (
                  <View style={styles.badge}>
                    <Badge count={total} color={colors.danger} />
                  </View>
                )}
              </View>
              <Text look="tiny" color={color} numberOfLines={1} maxFontSizeMultiplier={1.1}>
                {t(name)}
              </Text>
            </Pressable>
          )
        })}
      </View>
      {role === "CITIZEN" && (
        <Press
          depth={0.92}
          onPress={() => router.push({ pathname: "/report/new", params: { start: "camera" } })}
          accessibilityLabel={t("home.report")}
          style={[styles.camera, { backgroundColor: tone.base }]}
        >
          <Camera size={26} color={colors.white} strokeWidth={2.2} />
        </Press>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  place: { position: "absolute", left: 16, right: 16, flexDirection: "row", justifyContent: "center", gap: 10 },
  dock: { flex: 1, maxWidth: 420, height: HEIGHT, flexDirection: "row", padding: EDGE, borderRadius: HEIGHT / 2, backgroundColor: colors.white, boxShadow: float },
  spot: { position: "absolute", top: EDGE, left: EDGE, height: HEIGHT - EDGE * 2, borderRadius: (HEIGHT - EDGE * 2) / 2 },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", gap: 3 },
  badge: { position: "absolute", left: 12, top: -8 },
  camera: { width: HEIGHT, height: HEIGHT, borderRadius: HEIGHT / 2, alignItems: "center", justifyContent: "center", boxShadow: float },
})
