import { Image } from "expo-image"
import { ThumbsUp } from "@/components/icons"
import { createElement } from "react"
import { ScrollView, StyleSheet, View } from "react-native"
import { ago, distance } from "@/lib/format"
import { useText } from "@/lib/i18n"
import { useWarmUp } from "@/lib/reports"
import { colors } from "@/lib/theme"
import type { Report } from "@/lib/types"
import { StatusTag, categoryIcon } from "../bits"
import { Press } from "../press"
import { openReport } from "../report-row"
import { Text } from "../text"

const WIDTH = 236

const Neighbor = ({ report }: { report: Report }) => {
  const { t } = useText()
  const warmUp = useWarmUp()
  return (
    <Press onPressIn={() => warmUp(report.id)} onPress={() => openReport(report.id)} accessibilityLabel={`${report.title}, ${t(`status.${report.status}`)}`} style={styles.card}>
      <View style={styles.picture}>
        {report.images[0] ? (
          <Image source={report.images[0]} style={StyleSheet.absoluteFill} contentFit="cover" transition={120} />
        ) : (
          createElement(categoryIcon(report.category), { size: 46, color: colors.ink, strokeWidth: 1.6 })
        )}
        {report.supportCount > 0 && (
          <View style={styles.support}>
            <ThumbsUp size={13} color={colors.ink} strokeWidth={2.3} />
            <Text look="label">{report.supportCount}</Text>
          </View>
        )}
      </View>
      <View style={styles.text}>
        <Text look="strong" numberOfLines={2}>
          {report.title}
        </Text>
        <View style={styles.facts}>
          <StatusTag status={report.status} small isHeld={Boolean(report.hold)} />
          <Text look="small" color={colors.muted}>
            {report.distance === undefined ? ago(report.createdAt) : distance(report.distance)}
          </Text>
        </View>
      </View>
    </Press>
  )
}

export const Neighbors = ({ reports }: { reports: Report[] }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={WIDTH + 12} decelerationRate="fast" style={styles.strip} contentContainerStyle={styles.row}>
    {reports.map((report) => (
      <Neighbor key={report.id} report={report} />
    ))}
  </ScrollView>
)

const styles = StyleSheet.create({
  strip: { marginHorizontal: -20, marginTop: 4 },
  row: { gap: 12, paddingHorizontal: 20 },
  card: { width: WIDTH, gap: 12 },
  picture: { height: 158, alignItems: "center", justifyContent: "center", borderRadius: 28, overflow: "hidden", backgroundColor: colors.fill },
  support: { position: "absolute", right: 10, bottom: 10, flexDirection: "row", alignItems: "center", gap: 5, minHeight: 28, paddingHorizontal: 11, borderRadius: 14, backgroundColor: colors.white },
  text: { gap: 3, paddingHorizontal: 4 },
  facts: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
})
