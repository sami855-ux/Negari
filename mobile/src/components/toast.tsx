import { NotificationFeedbackType, notificationAsync } from "expo-haptics"
import { CircleAlert, CircleCheck, Info } from "lucide-react-native"
import { useEffect, useSyncExternalStore } from "react"
import { Pressable, StyleSheet, View } from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Animated, { FadeInUp, FadeOutUp, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { scheduleOnRN } from "react-native-worklets"
import { useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import { Text } from "./text"

type Kind = "success" | "error" | "info"
type Extra = { hint?: string; onPress?: () => void }
type Item = Extra & { id: number; kind: Kind; text: string }

let current: Item | null = null
let nextId = 1
const listeners = new Set<() => void>()
const show = (item: Item | null) => {
  current = item
  listeners.forEach((listener) => listener())
}
const say = (kind: Kind) => (text: string, extra?: Extra) => show({ id: nextId++, kind, text, ...extra })

export const toast = { success: say("success"), error: say("error"), info: say("info") }

const listen = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
const hide = () => show(null)

const Message = ({ item }: { item: Item }) => {
  const tone = useTone()
  const drag = useSharedValue(0)
  useEffect(() => {
    if (item.kind !== "info") notificationAsync(item.kind === "success" ? NotificationFeedbackType.Success : NotificationFeedbackType.Error).catch(() => {})
    const timer = setTimeout(() => current?.id === item.id && hide(), item.kind === "error" || item.hint ? 5500 : 3200)
    return () => clearTimeout(timer)
  }, [item])

  const swipe = Gesture.Pan()
    .onUpdate(({ translationY }) => {
      drag.set(Math.min(translationY, 12))
    })
    .onEnd(({ translationY, velocityY }) => {
      if (translationY < -24 || velocityY < -400) scheduleOnRN(hide)
      else drag.set(withSpring(0))
    })
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: drag.get() }] }))
  const Icon = { success: CircleCheck, error: CircleAlert, info: Info }[item.kind]

  return (
    <GestureDetector gesture={swipe}>
      <Animated.View entering={FadeInUp.springify().damping(18).stiffness(180)} exiting={FadeOutUp.duration(180)}>
        <Animated.View style={moved}>
          <Pressable
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            onPress={() => {
              hide()
              item.onPress?.()
            }}
            style={styles.message}
          >
            <Icon size={22} color={item.kind === "error" ? colors.danger : tone.base} />
            <View style={styles.text}>
              <Text look="strong">{item.text}</Text>
              {item.hint && (
                <Text look="small" color={colors.muted} numberOfLines={3}>
                  {item.hint}
                </Text>
              )}
            </View>
          </Pressable>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  )
}

export const Toasts = () => {
  const item = useSyncExternalStore(listen, () => current, () => current)
  const { top } = useSafeAreaInsets()
  return (
    <View pointerEvents="box-none" style={[styles.place, { top: top + 8 }]}>
      {item && <Message key={item.id} item={item} />}
    </View>
  )
}

const styles = StyleSheet.create({
  place: { position: "absolute", left: 14, right: 14, zIndex: 100, alignItems: "center" },
  message: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    maxWidth: 480,
    paddingVertical: 13,
    paddingHorizontal: 15,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    boxShadow: "0 8px 24px rgba(20, 24, 27, 0.14)",
  },
  text: { flexShrink: 1, gap: 2 },
})
