import { CircleCheck, Coffee, Navigation } from "@/components/icons"
import { router } from "expo-router"
import { StyleSheet, View } from "react-native"
import { dateTime, place } from "@/lib/format"
import { useList, usePull } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { openDirections } from "@/lib/links"
import { useWarmUp } from "@/lib/reports"
import { useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Report } from "@/lib/types"
import { Empty, Failed, Loading, Section, SeverityTag } from "../bits"
import { Button, IconButton } from "../button"
import { Press } from "../press"
import { useStep, useWaiting } from "../report/steps"
import { ReportRow, openReport } from "../report-row"
import { Ring } from "../ring"
import { OfflineBar, TabPage, TabTitle } from "../screen"
import { Text } from "../text"
import { OutboxCard } from "./outbox-card"
import { PushCard } from "./push-card"

/** The next job with everything it takes: where it is, by when, and the step that comes now. */
const Next = ({ report }: { report: Report }) => {
  const { t } = useText()
  const tone = useTone()
  const warmUp = useWarmUp()
  const { take, isBusy } = useStep(report)
  const isWaiting = useWaiting(report.id)
  const isStarted = report.status === "IN_PROGRESS"
  const go = () => (isStarted ? router.push({ pathname: "/report/[id]/[action]", params: { id: report.id, action: "resolve" } }) : take("start"))
  return (
    <View style={[styles.next, { backgroundColor: tone.soft }]}>
      <Press depth={0.985} onPressIn={() => warmUp(report.id)} onPress={() => openReport(report.id)} style={styles.job}>
        <View style={styles.row}>
          <Ring report={report} size={76} />
          <View style={styles.grow}>
            <Text look="label" color={tone.base}>
              {t(isStarted ? "tasks.working" : "tasks.next")}
            </Text>
            <Text look="heading" numberOfLines={3}>
              {report.title}
            </Text>
          </View>
        </View>
        <View style={styles.facts}>
          <Text>{place(report)}</Text>
          <View style={styles.tags}>
            {report.dueAt && (
              <Text look="label" color={report.isOverdue ? colors.danger : tone.deep}>
                {t(report.isOverdue ? "detail.wasDue" : "detail.due", { date: dateTime(report.dueAt) })}
              </Text>
            )}
            <SeverityTag severity={report.severity} />
          </View>
        </View>
      </Press>
      <View style={styles.buttons}>
        <IconButton look="fill" icon={Navigation} label={t("detail.directions")} onPress={() => openDirections(report.location)} style={styles.directions} />
        <Button onPress={go} busy={isBusy} disabled={isWaiting} style={styles.grow}>
          {t(isWaiting ? "offline.waiting" : isStarted ? "do.resolve" : "do.start")}
        </Button>
      </View>
    </View>
  )
}

const Group = ({ title, reports }: { title: string; reports: Report[] }) =>
  reports.length ? (
    <Section title={title}>
      {reports.map((report) => (
        <ReportRow key={report.id} report={report} />
      ))}
    </Section>
  ) : null

export const WorkerHome = () => {
  const { t, tn } = useText()
  const { data, error, refetch } = useList<Report>("/reports?sort=due&status=VERIFIED,IN_PROGRESS,RESOLVED&pageSize=50")
  const pull = usePull(refetch)
  const tasks = data?.data ?? []
  const held = tasks.filter(({ status, hold }) => status !== "RESOLVED" && hold)
  const open = tasks.filter(({ status, hold }) => status !== "RESOLVED" && !hold)
  const late = open.filter(({ isOverdue }) => isOverdue).length
  const waiting = tasks.filter(({ status, confirmedAt }) => status === "RESOLVED" && !confirmedAt)
  const next = open.find(({ status }) => status === "IN_PROGRESS") ?? open[0]
  const rest = open.filter(({ id }) => id !== next?.id)
  const note = data && (open.length ? [tn("tasks.open", open.length), late && t("tasks.late", { n: late })].filter(Boolean).join(", ") : t("tasks.none"))

  return (
    <TabPage pull={pull}>
      <TabTitle title={t("tasks.title")} note={note} />
      <OfflineBar />
      {next && <Next key={next.id} report={next} />}
      <OutboxCard />
      <PushCard />
      {data ? (
        <>
          <Group title={t("tasks.working")} reports={rest.filter(({ status }) => status === "IN_PROGRESS")} />
          <Group title={t("tasks.toStart")} reports={rest.filter(({ status }) => status === "VERIFIED")} />
          <Group title={t("tasks.held")} reports={held} />
          <Group title={t("tasks.waiting")} reports={waiting} />
          {!open.length && (
            <Empty icon={waiting.length ? CircleCheck : Coffee} title={t("tasks.empty")}>
              {t("tasks.emptyHint")}
            </Empty>
          )}
        </>
      ) : error ? (
        <Failed error={error} retry={refetch} />
      ) : (
        <Loading />
      )}
    </TabPage>
  )
}

const styles = StyleSheet.create({
  next: { gap: 20, padding: 12, borderRadius: 34 },
  job: { gap: 16, paddingTop: 8, paddingHorizontal: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 16 },
  grow: { flex: 1, gap: 2 },
  facts: { gap: 6 },
  tags: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 16, rowGap: 4 },
  buttons: { flexDirection: "row", gap: 8 },
  directions: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.white },
})
