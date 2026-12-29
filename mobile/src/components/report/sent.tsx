import { router } from "expo-router"
import { Check, CloudUpload } from "lucide-react-native"
import { useEffect } from "react"
import { StyleSheet, View } from "react-native"
import Animated, { Easing, FadeInUp, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming, ZoomIn } from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import Svg, { Circle } from "react-native-svg"
import { useText } from "@/lib/i18n"
import { colors, tones } from "@/lib/theme"
import type { Report } from "@/lib/types"
import { Button } from "../button"
import { goBack } from "../screen"
import { Text } from "../text"
import { TrailBar } from "../trail"

const AnimatedCircle = Animated.createAnimatedComponent(Circle)
const AROUND = 2 * Math.PI * 46

const Ring = ({ color }: { color: string }) => {
  const isStill = useReducedMotion()
  const left = useSharedValue(isStill ? 0 : AROUND)
  useEffect(() => {
    left.set(withDelay(120, withTiming(0, { duration: 650, easing: Easing.out(Easing.cubic) })))
  }, [left])
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: left.get() }))
  return (
    <Svg width={104} height={104} style={styles.ring}>
      <AnimatedCircle cx={52} cy={52} r={46} fill="none" stroke={color} strokeWidth={5} strokeLinecap="round" strokeDasharray={AROUND} animatedProps={drawn} />
    </Svg>
  )
}

/** The report is on its way, or safe on the phone until there is a connection. */
export const Sent = ({ report }: { report: Report | null }) => {
  const { t } = useText()
  const { top, bottom } = useSafeAreaInsets()
  const tone = tones.CITIZEN
  const Icon = report ? Check : CloudUpload
  return (
    <View style={[styles.page, { paddingTop: top + 24, paddingBottom: bottom + 20 }]}>
      <View style={styles.middle}>
        <View style={styles.badge}>
          <Ring color={report ? tone.base : colors.faint} />
          <Animated.View entering={ZoomIn.duration(300).delay(480)}>
            <Icon size={44} color={report ? tone.base : colors.muted} strokeWidth={report ? 3 : 2} />
          </Animated.View>
        </View>
        <Animated.View entering={FadeInUp.duration(320).delay(560)} style={styles.text}>
          <Text look="title" center accessibilityRole="header">
            {t(report ? "report.sentTitle" : "report.keptTitle")}
          </Text>
          <Text color={colors.muted} center>
            {t(report ? "report.sentHint" : "report.keptHint")}
          </Text>
        </Animated.View>
        {report && (
          <Animated.View entering={FadeInUp.duration(320).delay(700)} style={styles.card}>
            <View style={styles.row}>
              <Text look="strong" numberOfLines={2} style={styles.title}>
                {report.title}
              </Text>
              <Text look="label" color={colors.muted}>
                {report.code}
              </Text>
            </View>
            <TrailBar report={report} animated />
          </Animated.View>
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
  page: { flex: 1, width: "100%", maxWidth: 560, alignSelf: "center", paddingHorizontal: 24, backgroundColor: colors.paper },
  middle: { flex: 1, alignItems: "center", justifyContent: "center", gap: 26 },
  badge: { width: 104, height: 104, alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", transform: [{ rotate: "-90deg" }] },
  text: { gap: 8, maxWidth: 330 },
  card: { alignSelf: "stretch", gap: 14, padding: 16, borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: colors.white },
  row: { flexDirection: "row", alignItems: "baseline", gap: 12 },
  title: { flex: 1 },
  buttons: { gap: 10 },
})
