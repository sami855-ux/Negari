import { StyleSheet, View } from "react-native"
import { dateTime, trailSteps } from "@/lib/format"
import { useText } from "@/lib/i18n"
import { useMe } from "@/lib/session"
import { colors, tones } from "@/lib/theme"
import type { Report } from "@/lib/types"
import { Text } from "../text"
import { nextLine } from "./steps"

/** One sentence about what happens now, in the color of whoever has to do it. */
export const Now = ({ report }: { report: Report }) => {
  const { t } = useText()
  const me = useMe()
  const steps = trailSteps(report)
  const next = steps.find(({ state }) => state === "next")
  const isStopped = report.status === "REJECTED"
  const role = report.status === "NEEDS_MORE_INFO" ? "CITIZEN" : (next?.role ?? "CITIZEN")
  const tone = isStopped ? { base: "#a9b2b7", deep: colors.ink, soft: colors.fill } : tones[role]
  const isOpen = !["RESOLVED", "REJECTED"].includes(report.status)
  return (
    <View style={[styles.box, { backgroundColor: tone.soft }]}>
      <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {steps.map(({ key, role: owner, state }) => (
          <View key={key} style={[styles.part, { backgroundColor: state === "next" ? colors.white : isStopped ? tone.base : tones[owner].base }]} />
        ))}
      </View>
      <Text look="heading" color={tone.deep}>
        {t(nextLine(report, me))}
      </Text>
      {isStopped && report.rejectionReason && <Text>{report.rejectionReason}</Text>}
      {report.dueAt && isOpen && (
        <Text look="label" color={report.isOverdue ? colors.danger : tone.deep}>
          {t(report.isOverdue ? "detail.wasDue" : "detail.due", { date: dateTime(report.dueAt) })}
        </Text>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: 8, padding: 20, borderRadius: 28 },
  bar: { flexDirection: "row", gap: 5, marginBottom: 8 },
  part: { flex: 1, height: 6, borderRadius: 3 },
})
