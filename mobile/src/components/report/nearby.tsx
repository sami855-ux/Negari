import { Check, ThumbsUp } from "@/components/icons"
import { StyleSheet, View } from "react-native"
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated"
import { query } from "@/lib/api"
import { distance } from "@/lib/format"
import { useGet, useSend } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Report, Spot } from "@/lib/types"
import { Button } from "../button"
import { Press } from "../press"
import { openReport } from "../report-row"
import { Ring } from "../ring"
import { Text } from "../text"

const Row = ({ report }: { report: Report }) => {
  const { t } = useText()
  const tone = useTone()
  const { send, isPending } = useSend({ done: t("detail.supportThanks"), refresh: ["/reports/nearby", "/reports/feed"] })
  return (
    <View style={styles.row}>
      <Press onPress={() => openReport(report.id)} style={styles.open}>
        <Ring report={report} size={54} />
        <View style={styles.text}>
          <Text look="strong" numberOfLines={2}>
            {report.title}
          </Text>
          <Text look="small" color={colors.muted}>
            {t("place.away", { distance: distance(report.distance ?? 0) })}
          </Text>
        </View>
      </Press>
      {report.isSupported ? (
        <Animated.View entering={FadeIn} style={styles.added}>
          <Check size={18} color={tone.base} strokeWidth={2.8} />
          <Text look="label" color={tone.deep}>
            {t("report.added")}
          </Text>
        </Animated.View>
      ) : (
        <Button small look="light" icon={ThumbsUp} busy={isPending} onPress={() => send({ path: `/reports/${report.id}/support`, method: "PUT" })}>
          {t("report.meToo")}
        </Button>
      )}
    </View>
  )
}

/** A second report about the same hole costs everyone time, a second voice doesn't. */
export const Nearby = ({ spot }: { spot: Spot }) => {
  const { t } = useText()
  const { data } = useGet<Report[]>(`/reports/nearby${query({ latitude: spot.latitude.toFixed(5), longitude: spot.longitude.toFixed(5) })}`)
  if (!data?.length) return null
  return (
    <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut} layout={LinearTransition} style={styles.box}>
      <View style={styles.head}>
        <Text look="heading">{t("report.nearby")}</Text>
        <Text look="small" color={colors.muted}>
          {t("report.nearbyHint")}
        </Text>
      </View>
      {data.slice(0, 3).map((report) => (
        <Row key={report.id} report={report} />
      ))}
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  box: { gap: 16, padding: 18, borderRadius: 30, backgroundColor: colors.fill },
  head: { gap: 3 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  open: { flex: 1, flexDirection: "row", alignItems: "center", gap: 13 },
  text: { flex: 1, gap: 1 },
  added: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 8 },
})
