import { createElement } from "react"
import { StyleSheet, View } from "react-native"
import { Empty, Failed, Loading, StatusTag, categoryIcon } from "@/components/bits"
import { Repeat } from "@/components/icons"
import { Press } from "@/components/press"
import { openReport } from "@/components/report-row"
import { Screen } from "@/components/screen"
import { Text } from "@/components/text"
import { ago, categoryName, dayOf, money } from "@/lib/format"
import { useGet, usePull } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { TroubleSpot } from "@/lib/types"

const Spot = ({ spot }: { spot: TroubleSpot }) => {
  const { t, tn } = useText()
  const tone = useTone()
  const { category, address, region, times, everyDays, lastAt, spent, plan, reports } = spot
  const facts = [everyDays && tn("spots.every", everyDays), t("spots.last", { time: ago(lastAt) }), spent > 0 && t("spots.spent", { amount: money(spent) })]
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.icon}>{createElement(categoryIcon(category), { size: 22, color: colors.ink, strokeWidth: 2 })}</View>
        <View style={styles.grow}>
          <Text look="strong">{categoryName(category)}</Text>
          <Text look="small" color={colors.muted} numberOfLines={2}>
            {[address, region?.name].filter(Boolean).join(", ")}
          </Text>
        </View>
        <Text look="heading" color={tone.base}>
          {tn("spots.times", times)}
        </Text>
      </View>
      <Text look="small" color={colors.muted}>
        {facts.filter(Boolean).join(", ")}
      </Text>
      {plan && (
        <Text look="label" color={tone.deep}>
          {t("spots.planned", { title: plan.title })}, {dayOf(plan.startsAt)}
        </Text>
      )}
      <View style={styles.reports}>
        {reports.slice(0, 3).map((report) => (
          <Press key={report.id} depth={0.985} onPress={() => openReport(report.id)} style={styles.report}>
            <Text look="label" numberOfLines={1} style={styles.grow}>
              {report.title}
            </Text>
            <StatusTag status={report.status} small />
          </Press>
        ))}
      </View>
    </View>
  )
}

export default function TroubleSpotsPage() {
  const { t } = useText()
  const { data, error, refetch } = useGet<TroubleSpot[]>("/stats/trouble-spots")
  return (
    <Screen title={t("spots.title")} pull={usePull(refetch)}>
      {data?.length ? (
        <>
          <Text color={colors.muted}>{t("spots.hint")}</Text>
          <View style={styles.list}>
            {data.map((spot) => (
              <Spot key={spot.id} spot={spot} />
            ))}
          </View>
        </>
      ) : data ? (
        <Empty icon={Repeat} title={t("spots.empty")}>
          {t("spots.emptyHint")}
        </Empty>
      ) : error ? (
        <Failed error={error} retry={refetch} />
      ) : (
        <Loading />
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  list: { gap: 10 },
  card: { gap: 10, padding: 18, borderRadius: 30, backgroundColor: colors.fill },
  head: { flexDirection: "row", alignItems: "center", gap: 13 },
  icon: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: colors.white },
  reports: { gap: 6, marginTop: 4 },
  report: { minHeight: 46, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, borderRadius: 23, backgroundColor: colors.white },
})
