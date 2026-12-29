import { useEffect } from "react"
import { StyleSheet, View } from "react-native"
import Animated, { Easing, FadeIn, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated"
import Svg, { Circle, Path } from "react-native-svg"
import type { Key } from "@/lib/i18n"
import { useText } from "@/lib/i18n"
import { colors, tones } from "@/lib/theme"
import type { Role } from "@/lib/types"
import { Text } from "./text"

const AnimatedPath = Animated.createAnimatedComponent(Path)
const AnimatedCircle = Animated.createAnimatedComponent(Circle)

const LINES: { path: string; length: number; role: Role; start: number; time: number }[] = [
  { path: "M7 25V7", length: 18, role: "CITIZEN", start: 350, time: 520 },
  { path: "M7 7l18 18", length: 25.5, role: "OFFICER", start: 900, time: 620 },
  { path: "M25 25V7", length: 18, role: "WORKER", start: 1560, time: 520 },
]

const Line = ({ path, length, role, start, time, isStill }: (typeof LINES)[number] & { isStill: boolean }) => {
  const left = useSharedValue(isStill ? 0 : length)
  useEffect(() => {
    left.set(withDelay(start, withTiming(0, { duration: time, easing: Easing.inOut(Easing.cubic) })))
  }, [left, start, time])
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: left.get(), strokeOpacity: left.get() >= length ? 0 : 1 }))
  return <AnimatedPath d={path} stroke={tones[role].base} strokeWidth={3.4} strokeLinecap="round" strokeDasharray={[length, length + 6]} animatedProps={drawn} />
}

const Stop = ({ x, y, role, start, isLast, isStill }: { x: number; y: number; role: Role; start: number; isLast?: boolean; isStill: boolean }) => {
  const radius = useSharedValue(isStill ? 3.3 : 0)
  useEffect(() => {
    const grow = withDelay(start, withTiming(3.3, { duration: 320, easing: Easing.out(Easing.back(2)) }))
    const breathe = withRepeat(withSequence(withTiming(3.8, { duration: 900 }), withTiming(3.3, { duration: 900 })), -1)
    radius.set(isStill ? 3.3 : isLast ? withSequence(grow, breathe) : grow)
  }, [isLast, isStill, radius, start])
  const size = useAnimatedProps(() => ({ r: radius.get() }))
  return <AnimatedCircle cx={x} cy={y} fill={tones[role].base} animatedProps={size} />
}

const NAMES: { key: Key; role: Role; at: object; delay: number }[] = [
  { key: "step.reported", role: "CITIZEN", at: { left: 0, bottom: 0 }, delay: 500 },
  { key: "step.verified", role: "OFFICER", at: { left: 0, top: 0 }, delay: 1000 },
  { key: "step.started", role: "WORKER", at: { right: 0, bottom: 0 }, delay: 1650 },
  { key: "step.fixed", role: "WORKER", at: { right: 0, top: 0 }, delay: 2150 },
]

/** The logo is a report's way through the city: the resident tells, the officer verifies, the worker fixes. */
export const DrawnMark = ({ size }: { size: number }) => {
  const { t } = useText()
  const isStill = useReducedMotion()
  return (
    <View style={{ width: size, height: size + 76 }} accessible accessibilityLabel={t("welcome.example")}>
      <Svg width={size} height={size} viewBox="0 0 32 32" fill="none" style={styles.mark}>
        {LINES.map((line) => (
          <Line key={line.path} {...line} isStill={isStill} />
        ))}
        <Stop x={7} y={25} role="CITIZEN" start={100} isStill={isStill} />
        <Stop x={25} y={7} role="WORKER" start={2050} isLast isStill={isStill} />
      </Svg>
      {NAMES.map(({ key, role, at, delay }) => (
        <Animated.View key={key} entering={FadeIn.duration(300).delay(isStill ? 0 : delay)} style={[styles.name, at]}>
          <Text look="label">{t(key)}</Text>
          <Text look="small" color={colors.muted}>
            {t(`role.${role}`)}
          </Text>
        </Animated.View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  mark: { marginVertical: 38 },
  name: { position: "absolute", width: "48%", alignItems: "center" },
})
