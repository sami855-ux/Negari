import { StyleSheet, View } from "react-native"
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated"
import { useDebounced, useGet } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { colors } from "@/lib/theme"
import type { Plan, Spot } from "@/lib/types"
import { span } from "@/lib/format"
import { CalendarDays } from "../icons"
import { Text } from "../text"

/** Water that is off because of planned work needs no report. */
export const PlannedHere = ({ spot }: { spot: Spot }) => {
  const { t } = useText()
  const { latitude, longitude } = useDebounced(spot, 500)
  const { data } = useGet<Plan[]>(`/public/plans?latitude=${latitude.toFixed(5)}&longitude=${longitude.toFixed(5)}`, { staleTime: 60_000 })
  const plan = data?.find(({ state }) => state === "NOW") ?? data?.[0]
  if (!plan) return null
  return (
    <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(140)} layout={LinearTransition.duration(180)} style={styles.box}>
      <CalendarDays size={23} color={colors.warn} style={styles.icon} />
      <View style={styles.text}>
        <Text look="strong">{t("plan.here")}</Text>
        <Text>{plan.title}</Text>
        <Text look="small" color={colors.muted}>
          {span(plan.startsAt, plan.endsAt)}
        </Text>
        <Text look="small" color={colors.muted}>
          {t("plan.hereHint")}
        </Text>
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  box: { flexDirection: "row", gap: 14, padding: 18, borderRadius: 28, backgroundColor: colors.warnSoft },
  icon: { marginTop: 1 },
  text: { flex: 1, gap: 3 },
})
