import { useEffect } from "react"
import { StyleSheet, View } from "react-native"
import Animated, { Easing, FadeInDown, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated"
import { ago } from "@/lib/format"
import { useGet } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { colors } from "@/lib/theme"
import type { Alert } from "@/lib/types"
import { Button } from "../button"
import { Siren } from "../icons"
import { Press } from "../press"
import { useAnswer } from "../report/steps"
import { openReport } from "../report-row"
import { Text } from "../text"

const SOFT = "rgba(255, 255, 255, 0.86)"

const Pulse = () => {
  const glow = useSharedValue(0.4)
  useEffect(() => {
    glow.set(withRepeat(withTiming(1, { duration: 850, easing: Easing.inOut(Easing.quad) }), -1, true))
  }, [glow])
  const look = useAnimatedStyle(() => ({ opacity: glow.get() }))
  return (
    <View style={styles.sign}>
      <Animated.View style={[styles.glow, look]} />
      <Siren size={24} color={colors.white} />
    </View>
  )
}

const Card = ({ alert }: { alert: Alert }) => {
  const { t } = useText()
  const { answer, isPending } = useAnswer(alert.id)
  return (
    <Animated.View entering={FadeInDown.duration(240)} exiting={FadeOut.duration(160)} layout={LinearTransition.duration(200)} style={styles.card}>
      <Press depth={0.985} onPress={() => openReport(alert.id)} style={styles.top}>
        <Pulse />
        <View style={styles.text}>
          <Text look="strong" color={colors.white} numberOfLines={2}>
            {alert.title}
          </Text>
          <Text look="small" color={SOFT} numberOfLines={2}>
            {[t(alert.isRaised ? "alert.nobody" : "report.urgent"), alert.place, ago(alert.alertedAt)].filter(Boolean).join(", ")}
          </Text>
        </View>
      </Press>
      <Button look="light" busy={isPending} onPress={answer} style={styles.button}>
        {t("do.answer-alert")}
      </Button>
    </Animated.View>
  )
}

/** Emergencies stay on top of the list until somebody takes them. */
export const Alerts = () => {
  const { data } = useGet<Alert[]>("/reports/alerts", { refetchInterval: 60_000 })
  if (!data?.length) return null
  return (
    <View style={styles.list} accessibilityLiveRegion="assertive">
      {data.map((alert) => (
        <Card key={alert.id} alert={alert} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  card: { gap: 14, padding: 14, borderRadius: 32, backgroundColor: colors.danger },
  top: { flexDirection: "row", alignItems: "center", gap: 14 },
  sign: { width: 50, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center" },
  glow: { ...StyleSheet.absoluteFill, borderRadius: 25, backgroundColor: "rgba(255, 255, 255, 0.24)" },
  text: { flex: 1, gap: 2 },
  button: { minHeight: 50 },
})
