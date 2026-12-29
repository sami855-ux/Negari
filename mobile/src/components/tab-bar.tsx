import { router } from "expo-router"
import type { BottomTabBarProps } from "expo-router/js-tabs"
import { Home, Inbox, ListTodo, type LucideIcon, Map, Plus, UserRound } from "lucide-react-native"
import { useEffect, useState } from "react"
import { Pressable, StyleSheet, View } from "react-native"
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { type Key, useText } from "@/lib/i18n"
import { useMe, useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import { useUnread } from "@/lib/unread"
import { Badge } from "./bits"
import { Press } from "./press"
import { Text } from "./text"

const TABS: Record<string, { icon: LucideIcon; name: Key }> = {
  index: { icon: Home, name: "tab.home" },
  map: { icon: Map, name: "tab.map" },
  inbox: { icon: Inbox, name: "tab.inbox" },
  profile: { icon: UserRound, name: "tab.profile" },
}

export const TabBar = ({ state, navigateToTab }: BottomTabBarProps) => {
  const { t } = useText()
  const { role } = useMe()
  const tone = useTone()
  const { bottom } = useSafeAreaInsets()
  const { total } = useUnread()
  const [width, setWidth] = useState(0)
  const isCitizen = role === "CITIZEN"
  const count = isCitizen ? 5 : 4
  const place = isCitizen && state.index > 1 ? state.index + 1 : state.index
  const slide = useSharedValue(place)
  useEffect(() => {
    slide.set(withSpring(place, { damping: 20, stiffness: 220 }))
  }, [place, slide])
  const line = useAnimatedStyle(() => ({ transform: [{ translateX: slide.get() * (width / count) + (width / count - 28) / 2 }] }))
  const home: { icon: LucideIcon; name: Key } =
    role === "CITIZEN" ? TABS.index : role === "WORKER" ? { icon: ListTodo, name: "tab.tasks" } : { icon: ListTodo, name: "tab.reports" }

  return (
    <View style={[styles.bar, { paddingBottom: bottom }]}>
      <View style={styles.row} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
        {width > 0 && <Animated.View style={[styles.line, { backgroundColor: tone.base }, line]} />}
        {state.routes.map((route, index) => {
          const { icon: Icon, name } = route.name === "index" ? home : TABS[route.name]
          const isOn = state.index === index
          const color = isOn ? tone.base : colors.muted
          return [
            isCitizen && index === 2 && (
              <View key="add" style={styles.tab}>
                <Press depth={0.92} onPress={() => router.push("/report/new")} accessibilityLabel={t("home.report")} style={[styles.add, { backgroundColor: tone.base }]}>
                  <Plus size={28} color={colors.white} strokeWidth={2.4} />
                </Press>
              </View>
            ),
            <Pressable
              key={route.key}
              onPress={() => navigateToTab(route.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isOn }}
              accessibilityLabel={t(name)}
              style={styles.tab}
            >
              <View>
                <Icon size={23} color={color} strokeWidth={isOn ? 2.3 : 2} />
                {route.name === "inbox" && total > 0 && (
                  <View style={styles.badge}>
                    <Badge count={total} color={colors.danger} />
                  </View>
                )}
              </View>
              <Text look="tiny" color={color} numberOfLines={1} maxFontSizeMultiplier={1.15}>
                {t(name)}
              </Text>
            </Pressable>,
          ]
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.white },
  row: { flexDirection: "row", width: "100%", maxWidth: 620, alignSelf: "center" },
  line: { position: "absolute", top: -1, left: 0, width: 28, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
  tab: { flex: 1, height: 62, alignItems: "center", justifyContent: "center", gap: 5 },
  add: { width: 52, height: 46, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", left: 13, top: -7 },
})
