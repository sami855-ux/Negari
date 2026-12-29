import { router } from "expo-router"
import { ThumbsUp } from "@/components/icons"
import { memo } from "react"
import { StyleSheet, View } from "react-native"
import { ago, distance, place } from "@/lib/format"
import { useText } from "@/lib/i18n"
import { useWarmUp } from "@/lib/reports"
import { colors } from "@/lib/theme"
import type { Report } from "@/lib/types"
import { StatusTag } from "./bits"
import { Press } from "./press"
import { Ring } from "./ring"
import { Text } from "./text"

export const openReport = (id: string) => router.push({ pathname: "/report/[id]", params: { id } })

export const ReportRow = memo(function ReportRow({ report }: { report: Report }) {
  const { t } = useText()
  const warmUp = useWarmUp()
  return (
    <Press
      depth={0.98}
      onPressIn={() => warmUp(report.id)}
      onPress={() => openReport(report.id)}
      accessibilityLabel={`${report.title}, ${t(report.hold ? "status.HELD" : `status.${report.status}`)}`}
      style={styles.row}
    >
      <Ring report={report} />
      <View style={styles.text}>
        <Text look="strong" numberOfLines={2}>
          {report.title}
        </Text>
        <Text look="small" color={colors.muted} numberOfLines={1}>
          {report.distance === undefined ? place(report) : t("place.away", { distance: distance(report.distance) })}
        </Text>
        <View style={styles.facts}>
          <StatusTag status={report.status} isHeld={Boolean(report.hold)} />
          {report.supportCount > 0 && (
            <View style={styles.support}>
              <ThumbsUp size={13} color={colors.muted} />
              <Text look="small" color={colors.muted}>
                {report.supportCount}
              </Text>
            </View>
          )}
          <Text look={report.isOverdue ? "label" : "small"} color={report.isOverdue ? colors.danger : colors.muted} style={styles.time} numberOfLines={1}>
            {report.isOverdue ? t("detail.late") : ago(report.createdAt)}
          </Text>
        </View>
      </View>
    </Press>
  )
})

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 13 },
  text: { flex: 1, gap: 1 },
  facts: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8, marginTop: 4 },
  support: { flexDirection: "row", alignItems: "center", gap: 4 },
  time: { flexGrow: 1, textAlign: "right" },
})
