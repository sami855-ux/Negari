import { CircleCheck, Coffee, Navigation } from "lucide-react-native"
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native"
import { dateTime, place } from "@/lib/format"
import { useList, usePull } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { openDirections } from "@/lib/links"
import { useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Report } from "@/lib/types"
import { Card, Empty, Failed, Loading, Rise, SectionTitle, Thumb } from "../bits"
import { Button } from "../button"
import { ReportCard, openReport } from "../report-card"
import { OfflineBar } from "../screen"
import { Text } from "../text"
import { Hero } from "./hero"
import { OutboxCard } from "./outbox-card"
import { PushCard } from "./push-card"

const Next = ({ report }: { report: Report }) => {
  const { t } = useText()
  const tone = useTone()
  return (
    <View style={styles.next}>
      <View style={styles.row}>
        <Thumb report={report} size={52} />
        <View style={styles.grow}>
          <Text look="small" color={tone.base}>
            {t("tasks.next")}
          </Text>
          <Text look="strong" numberOfLines={2}>
            {report.title}
          </Text>
          <Text look="small" color={colors.muted} numberOfLines={1}>
            {place(report)}
          </Text>
        </View>
      </View>
      {report.dueAt && (
        <Text look="small" color={report.isOverdue ? colors.danger : colors.muted}>
          {t(report.isOverdue ? "detail.wasDue" : "detail.due", { date: dateTime(report.dueAt) })}
        </Text>
      )}
      <View style={styles.row}>
        <Button look="plain" icon={Navigation} onPress={() => openDirections(report.location)} style={styles.half}>
          {t("detail.directions")}
        </Button>
        <Button onPress={() => openReport(report.id)} style={styles.half}>
          {t("open")}
        </Button>
      </View>
    </View>
  )
}

const Group = ({ title, reports, order }: { title: string; reports: Report[]; order: number }) =>
  reports.length ? (
    <Rise order={order} style={styles.group}>
      <SectionTitle>{title}</SectionTitle>
      {reports.map((report) => (
        <ReportCard key={report.id} report={report} />
      ))}
    </Rise>
  ) : null

export const WorkerHome = () => {
  const { t, tn } = useText()
  const tone = useTone()
  const { data, error, refetch } = useList<Report>("/reports?sort=due&status=VERIFIED,IN_PROGRESS,RESOLVED&pageSize=50")
  const pull = usePull(refetch)
  const tasks = data?.data ?? []
  const open = tasks.filter(({ status }) => status !== "RESOLVED")
  const late = open.filter(({ isOverdue }) => isOverdue).length
  const waiting = tasks.filter(({ status, confirmedAt }) => status === "RESOLVED" && !confirmedAt)
  const next = open.find(({ status }) => status === "IN_PROGRESS") ?? open[0]
  const rest = open.filter(({ id }) => id !== next?.id)
  const note = data && (open.length ? [tn("tasks.open", open.length), late && t("tasks.late", { n: late })].filter(Boolean).join(", ") : t("tasks.none"))

  return (
    <ScrollView showsVerticalScrollIndicator={false} refreshControl={<RefreshControl {...pull} tintColor={tone.base} colors={[tone.base]} />} contentContainerStyle={styles.page}>
      <Hero title={t("tasks.title")} note={note}>
        {next && <Next report={next} />}
      </Hero>
      <OfflineBar />
      <View style={styles.content}>
        <OutboxCard />
        <PushCard />
        {data ? (
          <>
            <Group order={0} title={t("tasks.working")} reports={rest.filter(({ status }) => status === "IN_PROGRESS")} />
            <Group order={1} title={t("tasks.toStart")} reports={rest.filter(({ status }) => status === "VERIFIED")} />
            <Group order={2} title={t("tasks.waiting")} reports={waiting} />
            {!open.length && (
              <Card>
                <Empty icon={waiting.length ? CircleCheck : Coffee} title={t("tasks.empty")}>
                  {t("tasks.emptyHint")}
                </Empty>
              </Card>
            )}
          </>
        ) : error ? (
          <Failed error={error} retry={refetch} />
        ) : (
          <Loading height={136} />
        )}
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { paddingBottom: 28 },
  content: { width: "100%", maxWidth: 720, alignSelf: "center", gap: 22, paddingHorizontal: 20, paddingTop: 20 },
  group: { gap: 10 },
  next: { gap: 13, padding: 14, borderRadius: 20, backgroundColor: colors.white },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  grow: { flex: 1, gap: 2 },
  half: { flex: 1, paddingHorizontal: 10 },
})
