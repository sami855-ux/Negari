import { StyleSheet, View } from "react-native"
import { dateTime, dayOf, trailSteps } from "@/lib/format"
import { useText } from "@/lib/i18n"
import { useMe } from "@/lib/session"
import { colors, tones } from "@/lib/theme"
import type { Me, Report } from "@/lib/types"
import { Combine, Pause, Siren } from "../icons"
import { Press } from "../press"
import { openReport } from "../report-row"
import { Text } from "../text"
import { nextLine } from "./steps"

const DANGER = { base: colors.danger, deep: "#7f1820", soft: colors.dangerSoft }
const WARN = { base: colors.warn, deep: "#5e3d00", soft: colors.warnSoft }
const STILL = { base: "#a9b2b7", deep: colors.ink, soft: colors.fill }

const useLines = (report: Report, me: Me) => {
  const { t } = useText()
  const { hold, alert, partner, rejectionReason, status, dueAt, isOverdue } = report
  const isOpen = status !== "RESOLVED" && status !== "REJECTED"
  const lines: { text: string; color?: string; isPlain?: boolean }[] = []
  if (status === "REJECTED" && rejectionReason) lines.push({ text: rejectionReason, isPlain: true })
  if (isOpen && hold?.note) lines.push({ text: hold.note, isPlain: true })
  if (isOpen && hold?.until) lines.push({ text: t("detail.until", { date: dayOf(hold.until) }) })
  if (isOpen && partner?.promisedAt) lines.push({ text: t("detail.promised", { date: dayOf(partner.promisedAt) }) })
  if (partner?.reference && me.role !== "CITIZEN") lines.push({ text: t("detail.reference", { number: partner.reference }) })
  if (alert?.answeredAt && alert.answeredBy) {
    const slots = { name: alert.answeredBy.username, date: dateTime(alert.answeredAt) }
    lines.push({ text: t(alert.answeredBy.id === me.id ? "detail.answeredByYou" : "detail.answered", slots) })
  }
  if (isOpen && dueAt && !hold) lines.push({ text: t(isOverdue ? "detail.wasDue" : "detail.due", { date: dateTime(dueAt) }), color: isOverdue ? colors.danger : undefined })
  return lines
}

const Joined = ({ report }: { report: Report }) => {
  const { t } = useText()
  const { joinedTo, isMine } = report
  if (!joinedTo) return null
  const inside = (
    <>
      <Combine size={21} color={colors.ink} />
      <Text look="label" style={styles.grow}>
        {t(isMine ? "detail.joinedMine" : "detail.joined", { code: joinedTo.code })}
      </Text>
    </>
  )
  return isMine ? (
    <View style={styles.joined}>{inside}</View>
  ) : (
    <Press depth={0.985} onPress={() => openReport(joinedTo.id)} style={styles.joined}>
      {inside}
    </Press>
  )
}

/** One sentence about what happens now, in the color of whoever has to do it. */
export const Now = ({ report }: { report: Report }) => {
  const { t } = useText()
  const me = useMe()
  const lines = useLines(report, me)
  const steps = trailSteps(report)
  const next = steps.find(({ state }) => state === "next")
  const { status, hold, partner, team, actions } = report
  const isStopped = status === "REJECTED"
  const isOpen = !isStopped && status !== "RESOLVED"
  const isAlert = Boolean(actions?.includes("answer-alert"))
  const isHeld = isOpen && Boolean(hold)
  const role = status === "NEEDS_MORE_INFO" ? "CITIZEN" : (next?.role ?? "CITIZEN")
  const tone = isAlert ? DANGER : isHeld ? WARN : isStopped ? STILL : tones[role]
  const name = partner?.name ?? team?.name
  const Icon = isAlert ? Siren : isHeld ? Pause : null

  const title = () => {
    if (isAlert) return t("next.alert")
    if (isHeld && hold) return t("event.HELD.named", { name: t(`hold.${hold.reason}`) })
    if (isOpen && partner && name) return t(partner.acceptedAt ? "next.partnerWorking" : "next.partnerWaiting", { name })
    return t(nextLine(report, me))
  }

  return (
    <View style={styles.all}>
      <View style={[styles.box, { backgroundColor: tone.soft }]}>
        <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {steps.map(({ key, role: owner, state }) => (
            <View key={key} style={[styles.part, { backgroundColor: state === "next" ? colors.white : isStopped || isHeld || isAlert ? tone.base : tones[owner].base }]} />
          ))}
        </View>
        <View style={styles.head}>
          {Icon && <Icon size={22} color={tone.base} strokeWidth={2.4} style={styles.icon} />}
          <Text look="heading" color={tone.deep} style={styles.grow}>
            {title()}
          </Text>
        </View>
        {lines.map(({ text, color, isPlain }) => (
          <Text key={text} look={isPlain ? "body" : "label"} color={color ?? (isPlain ? colors.ink : tone.deep)}>
            {text}
          </Text>
        ))}
      </View>
      <Joined report={report} />
    </View>
  )
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  all: { gap: 10 },
  box: { gap: 8, padding: 20, borderRadius: 28 },
  bar: { flexDirection: "row", gap: 5, marginBottom: 8 },
  part: { flex: 1, height: 6, borderRadius: 3 },
  head: { flexDirection: "row", gap: 10 },
  icon: { marginTop: 2 },
  joined: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 20, paddingVertical: 14, borderRadius: 28, backgroundColor: colors.fill },
})
