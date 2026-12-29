import { router } from "expo-router"
import { Check, CloudUpload } from "@/components/icons"
import { useEffect } from "react"
import { StyleSheet, View } from "react-native"
import Animated, { Easing, FadeInUp, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming, ZoomIn } from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import Svg, { Circle } from "react-native-svg"
import { type Key, useText } from "@/lib/i18n"
import { colors, tones } from "@/lib/theme"
import type { Report, Role } from "@/lib/types"
import { Button } from "../button"
import { goBack } from "../screen"
import { Text } from "../text"

const AnimatedCircle = Animated.createAnimatedComponent(Circle)
const SIZE = 116
const RADIUS = 53
const AROUND = 2 * Math.PI * RADIUS
const WAY: { key: Key; role: Role }[] = [
  { key: "way.officer", role: "OFFICER" },
  { key: "way.worker", role: "WORKER" },
  { key: "way.you", role: "CITIZEN" },
]

const Round = ({ color }: { color: string }) => {
  const isStill = useReducedMotion()
  const left = useSharedValue(isStill ? 0 : AROUND)
  useEffect(() => {
    left.set(withDelay(80, withTiming(0, { duration: 520, easing: Easing.out(Easing.cubic) })))
  }, [left])
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: left.get() }))
  return (
    <Svg width={SIZE} height={SIZE} style={styles.round}>
      <AnimatedCircle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke={color} strokeWidth={6} strokeLinecap="round" strokeDasharray={AROUND} animatedProps={drawn} />
    </Svg>
  )
}

/** The report is on its way, or safe on the phone until there is a connection. */
export const Sent = ({ report, isUrgent }: { report: Report | null; isUrgent?: boolean }) => {
  const { t } = useText()
  const { top, bottom } = useSafeAreaInsets()
  const tone = tones.CITIZEN
  const Icon = report ? Check : CloudUpload
  return (
    <View style={[styles.page, { paddingTop: top + 24, paddingBottom: Math.max(bottom, 16) }]}>
      <View style={styles.middle}>
        <View style={styles.badge}>
          <Round color={report ? tone.base : colors.faint} />
          <Animated.View entering={ZoomIn.duration(240).delay(360)}>
            <Icon size={50} color={report ? tone.base : colors.muted} strokeWidth={report ? 3 : 2} />
          </Animated.View>
        </View>
        <View style={styles.text}>
          <Text look="display" accessibilityRole="header">
            {t(report ? "report.sentTitle" : "report.keptTitle")}
          </Text>
          <Text color={colors.muted}>{t(report ? (isUrgent ? "report.sentUrgent" : "report.sentHint") : "report.keptHint")}</Text>
        </View>
        {report && (
          <View style={styles.way}>
            {WAY.map(({ key, role }, index) => (
              <Animated.View key={key} entering={FadeInUp.duration(260).delay(420 + index * 110)} style={styles.step}>
                <View style={[styles.dot, { backgroundColor: tones[role].soft }]}>
                  <Text look="label" color={tones[role].base} maxFontSizeMultiplier={1.1}>
                    {index + 1}
                  </Text>
                </View>
                <Text look="strong">{t(key)}</Text>
              </Animated.View>
            ))}
          </View>
        )}
      </View>
      <View style={styles.buttons}>
        {report && <Button onPress={() => router.replace({ pathname: "/report/[id]", params: { id: report.id } })}>{t("report.follow")}</Button>}
        <Button look={report ? "plain" : "primary"} onPress={goBack}>
          {t("report.done")}
        </Button>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, width: "100%", maxWidth: 560, alignSelf: "center", paddingHorizontal: 24, backgroundColor: colors.white },
  middle: { flex: 1, justifyContent: "center", gap: 30 },
  badge: { width: SIZE, height: SIZE, alignItems: "center", justifyContent: "center" },
  round: { position: "absolute", transform: [{ rotate: "-90deg" }] },
  text: { gap: 8 },
  way: { gap: 14 },
  step: { flexDirection: "row", alignItems: "center", gap: 14 },
  dot: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  buttons: { gap: 10 },
})
