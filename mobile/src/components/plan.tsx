import { router } from "expo-router"
import { StyleSheet, View } from "react-native"
import { dayParts, span } from "@/lib/format"
import { useText } from "@/lib/i18n"
import { useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Plan } from "@/lib/types"
import { Press } from "./press"
import { Text } from "./text"

export const openPlan = ({ id }: Pick<Plan, "id">) => router.dismissTo({ pathname: "/map", params: { plan: id, at: String(Date.now()) } })

const NOTES = { NOW: "plan.now", DONE: "plan.done", CANCELLED: "plan.cancelled" } as const

/** A day torn off a calendar, and what happens then. */
export const PlanCard = ({ plan, isFull }: { plan: Plan; isFull?: boolean }) => {
  const { t } = useText()
  const tone = useTone()
  const { state, title, startsAt, endsAt, place, region, description } = plan
  const { day, month } = dayParts(startsAt)
  const isNow = state === "NOW"
  const isOver = state === "DONE" || state === "CANCELLED"
  const front = isNow ? colors.white : isOver ? colors.muted : tone.deep
  return (
    <Press depth={0.985} disabled={isOver} onPress={() => openPlan(plan)} style={styles.card}>
      <View style={[styles.day, { backgroundColor: isNow ? tone.base : isOver ? "#e4e9ea" : tone.soft }]}>
        <Text look="tiny" color={front} numberOfLines={1} maxFontSizeMultiplier={1.1}>
          {month}
        </Text>
        <Text look="title" color={front} maxFontSizeMultiplier={1.1}>
          {day}
        </Text>
      </View>
      <View style={styles.text}>
        <Text look="strong" style={state === "CANCELLED" && styles.off}>
          {title}
        </Text>
        <Text look="small" color={colors.muted}>
          {span(startsAt, endsAt)}
        </Text>
        <Text look="small" color={colors.muted} numberOfLines={1}>
          {[place, region?.name].filter(Boolean).join(", ")}
        </Text>
        {isFull && description && <Text style={styles.about}>{description}</Text>}
        {state !== "PLANNED" && (
          <Text look="label" color={isOver ? colors.muted : tone.base} style={styles.note}>
            {t(NOTES[state])}
          </Text>
        )}
      </View>
    </Press>
  )
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "flex-start", gap: 15, padding: 14, borderRadius: 30, backgroundColor: colors.fill },
  day: { width: 62, alignItems: "center", gap: 1, paddingVertical: 10, paddingHorizontal: 4, borderRadius: 20 },
  text: { flex: 1, gap: 2, paddingVertical: 3, paddingRight: 4 },
  off: { textDecorationLine: "line-through" },
  about: { marginTop: 6 },
  note: { marginTop: 4 },
})
