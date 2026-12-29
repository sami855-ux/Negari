import { router } from "expo-router"
import { ThumbsUp, TriangleAlert } from "lucide-react-native"
import { memo } from "react"
import { StyleSheet, View } from "react-native"
import { ago, distance, place } from "@/lib/format"
import { useText } from "@/lib/i18n"
import { colors } from "@/lib/theme"
import type { Report } from "@/lib/types"
import { StatusTag, Thumb } from "./bits"
import { Press } from "./press"
import { Text } from "./text"
import { TrailBar } from "./trail"

export const openReport = (id: string) => router.push({ pathname: "/report/[id]", params: { id } })

export const ReportCard = memo(function ReportCard({ report, onPress }: { report: Report; onPress?: () => void }) {
  const { t } = useText()
  const where = report.distance === undefined ? place(report) : t("place.away", { distance: distance(report.distance) })
  return (
    <Press depth={0.985} onPress={onPress ?? (() => openReport(report.id))} accessibilityLabel={`${report.title}, ${t(`status.${report.status}`)}`} style={styles.card}>
      <View style={styles.top}>
        <Thumb report={report} />
        <View style={styles.text}>
          <Text look="strong" numberOfLines={2}>
            {report.title}
          </Text>
          <Text look="small" color={colors.muted} numberOfLines={1}>
            {where}
          </Text>
        </View>
      </View>
      <TrailBar report={report} />
      <View style={styles.bottom}>
        <StatusTag status={report.status} />
        <View style={styles.facts}>
          {report.supportCount > 0 && (
            <View style={styles.fact}>
              <ThumbsUp size={14} color={colors.muted} />
              <Text look="small" color={colors.muted}>
                {report.supportCount}
              </Text>
            </View>
          )}
          {report.isOverdue ? (
            <View style={styles.fact}>
              <TriangleAlert size={14} color={colors.danger} />
              <Text look="label" color={colors.danger}>
                {t("detail.late")}
              </Text>
            </View>
          ) : (
            <Text look="small" color={colors.muted}>
              {ago(report.createdAt)}
            </Text>
          )}
        </View>
      </View>
    </Press>
  )
})

const styles = StyleSheet.create({
  card: { gap: 13, padding: 14, borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: colors.white },
  top: { flexDirection: "row", alignItems: "center", gap: 13 },
  text: { flex: 1, gap: 3 },
  bottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  facts: { flexDirection: "row", alignItems: "center", gap: 12 },
  fact: { flexDirection: "row", alignItems: "center", gap: 5 },
})
