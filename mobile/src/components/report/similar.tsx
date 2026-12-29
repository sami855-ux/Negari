import { router } from "expo-router"
import { StyleSheet, View } from "react-native"
import { ago, distance } from "@/lib/format"
import { useRefresh, useSend } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { colors } from "@/lib/theme"
import type { Report } from "@/lib/types"
import { Section } from "../bits"
import { Button } from "../button"
import { Press } from "../press"
import { openReport } from "../report-row"
import { Text } from "../text"
import { toast } from "../toast"

const Item = ({ report, other }: { report: Report; other: Report }) => {
  const { t } = useText()
  const refresh = useRefresh()
  const undo = useSend({ done: t("do.separate.done"), refresh: ["/reports"] })
  // The report that is further along stays, so the answer can be about the other one.
  const { send, isPending } = useSend<Report>({
    onDone: (main) => {
      const joinedId = main.id === report.id ? other.id : report.id
      toast.success(t("similar.done", { code: main.code }), { hint: t("similar.doneHint"), action: { name: t("undo"), onPress: () => undo.send({ path: `/reports/${joinedId}/separate` }) } })
      if (main.id !== report.id) router.replace({ pathname: "/report/[id]", params: { id: main.id } })
      refresh("/reports")
    },
  })
  return (
    <View style={styles.item}>
      <Press depth={0.985} onPress={() => openReport(other.id)} style={styles.grow}>
        <Text look="strong" numberOfLines={1}>
          {other.title}
        </Text>
        <Text look="small" color={colors.muted} numberOfLines={1}>
          {[distance(other.distance ?? 0), ago(other.createdAt)].join(", ")}
        </Text>
      </Press>
      <Button small look="light" busy={isPending} onPress={() => send({ path: `/reports/${report.id}/merge`, body: { reportId: other.id } })}>
        {t("similar.join")}
      </Button>
    </View>
  )
}

export const Similar = ({ report }: { report: Report }) => {
  const { t } = useText()
  if (!report.similar?.length || !report.actions?.includes("merge")) return null
  return (
    <Section title={t("similar.title")} style={styles.group}>
      <Text color={colors.muted}>{t("similar.hint")}</Text>
      <View style={styles.list}>
        {report.similar.map((other) => (
          <Item key={other.id} report={report} other={other} />
        ))}
      </View>
    </Section>
  )
}

const styles = StyleSheet.create({
  grow: { flex: 1, gap: 1 },
  group: { gap: 4 },
  list: { gap: 8, marginTop: 10 },
  item: { minHeight: 68, flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12, paddingLeft: 20, paddingRight: 14, borderRadius: 28, backgroundColor: colors.fill },
})
