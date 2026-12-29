import { router } from "expo-router"
import { useState } from "react"
import { StyleSheet, View } from "react-native"
import { money, number } from "@/lib/format"
import { useSend } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { useMe } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Cost, Report } from "@/lib/types"
import { Section } from "../bits"
import { IconButton } from "../button"
import { X } from "../icons"
import { Confirm } from "../sheet"
import { Text } from "../text"

export const Costs = ({ report }: { report: Report }) => {
  const { t } = useText()
  const me = useMe()
  const [leaving, setLeaving] = useState<Cost | null>(null)
  const { send, isPending } = useSend({ done: t("cost.removed"), onDone: () => setLeaving(null), refresh: ["/reports"] })
  const { costs, costTotal = 0, actions } = report
  const canAdd = actions?.includes("cost")
  if (!costs || (!costs.length && !canAdd)) return null
  const add = () => router.push({ pathname: "/report/[id]/[action]", params: { id: report.id, action: "cost" } })
  return (
    <Section title={t("cost.title")} action={canAdd ? t("do.cost") : undefined} onPress={canAdd ? add : undefined} style={styles.group}>
      {costs.length ? (
        <View style={styles.list}>
          {costs.map((cost) => (
            <View key={cost.id} style={styles.row}>
              <View style={styles.grow}>
                <Text look="strong">{cost.name}</Text>
                <Text look="small" color={colors.muted}>
                  {cost.quantity === 1 && !cost.unit
                    ? t(`cost.${cost.kind}`)
                    : t("cost.each", { amount: number(cost.quantity), unit: cost.unit ?? t("cost.OTHER.unit"), price: money(cost.unitPrice) })}
                </Text>
              </View>
              <Text look="strong">{money(cost.total)}</Text>
              {canAdd && (me.role !== "WORKER" || cost.addedBy?.id === me.id) && (
                <IconButton icon={X} size={18} color={colors.muted} label={t("cost.remove", { name: cost.name })} onPress={() => setLeaving(cost)} style={styles.remove} />
              )}
            </View>
          ))}
          <View style={styles.total}>
            <Text look="strong" style={styles.grow}>
              {t("cost.total")}
            </Text>
            <Text look="heading">{money(costTotal)}</Text>
          </View>
        </View>
      ) : (
        <Text color={colors.muted}>{t("cost.none")}</Text>
      )}
      <Confirm
        open={Boolean(leaving)}
        onClose={() => setLeaving(null)}
        danger
        busy={isPending}
        title={t("cost.removeAsk")}
        hint={leaving ? `${leaving.name}, ${money(leaving.total)}` : undefined}
        action={t("remove")}
        onConfirm={() => leaving && send({ path: `/reports/${report.id}/costs/${leaving.id}`, method: "DELETE" })}
      />
    </Section>
  )
}

const styles = StyleSheet.create({
  grow: { flex: 1, gap: 1 },
  group: { gap: 10 },
  list: { gap: 16, padding: 20, borderRadius: 30, backgroundColor: colors.fill },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  remove: { width: 32, height: 32, marginRight: -8 },
  total: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 2, paddingTop: 16, borderTopWidth: 1, borderTopColor: "#e1e6e8" },
})
