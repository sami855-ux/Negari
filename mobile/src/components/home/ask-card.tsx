import { router } from "expo-router"
import { StyleSheet, View } from "react-native"
import { type Key, useText } from "@/lib/i18n"
import { useWarmUp } from "@/lib/reports"
import { colors } from "@/lib/theme"
import type { Report } from "@/lib/types"
import { Button } from "../button"
import { Press } from "../press"
import { openReport } from "../report-row"
import { Ring } from "../ring"
import { Text } from "../text"

const ANSWERS: Partial<Record<Report["status"], { ask: Key; steps: ("reopen" | "confirm" | "provide-info")[] }>> = {
  RESOLVED: { ask: "next.confirm", steps: ["reopen", "confirm"] },
  NEEDS_MORE_INFO: { ask: "next.details", steps: ["provide-info"] },
}

/** A question the resident can answer without looking for the report first. */
export const AskCard = ({ report }: { report: Report }) => {
  const { t } = useText()
  const warmUp = useWarmUp()
  const answer = ANSWERS[report.status]
  if (!answer) return null
  return (
    <View style={styles.card}>
      <Press depth={0.985} onPressIn={() => warmUp(report.id)} onPress={() => openReport(report.id)} style={styles.top}>
        <Ring report={report} />
        <View style={styles.text}>
          <Text look="strong" numberOfLines={2}>
            {report.title}
          </Text>
          <Text look="small" color={colors.muted}>
            {t(answer.ask)}
          </Text>
        </View>
      </Press>
      <View style={styles.buttons}>
        {answer.steps.map((step, index) => (
          <Button
            key={step}
            look={index === answer.steps.length - 1 ? "primary" : "light"}
            onPress={() => router.push({ pathname: "/report/[id]/[action]", params: { id: report.id, action: step } })}
            style={styles.button}
          >
            {t(`do.${step}`)}
          </Button>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: { gap: 18, padding: 16, borderRadius: 32, backgroundColor: colors.fill },
  top: { flexDirection: "row", alignItems: "center", gap: 15 },
  text: { flex: 1, gap: 3 },
  buttons: { flexDirection: "row", gap: 8 },
  button: { flex: 1, minHeight: 50, paddingHorizontal: 10 },
})
