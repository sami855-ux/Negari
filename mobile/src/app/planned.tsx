import { useLocalSearchParams } from "expo-router"
import { StyleSheet, View } from "react-native"
import { Empty, Failed, Loading } from "@/components/bits"
import { CalendarDays } from "@/components/icons"
import { PlanCard } from "@/components/plan"
import { Screen } from "@/components/screen"
import { useGet, usePull } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import type { Plan } from "@/lib/types"

export default function PlannedPage() {
  const { t } = useText()
  const { id } = useLocalSearchParams<{ id?: string }>()
  const { data, error, refetch } = useGet<Plan[]>("/public/plans")
  // A notice can be about work that was cancelled, and that is no longer in the list.
  const isMissing = Boolean(id && data && !data.some((plan) => plan.id === id))
  const asked = useGet<Plan>(isMissing ? `/plans/${id}` : null)
  const pull = usePull(refetch)
  const plans = [...(asked.data ? [asked.data] : []), ...(data ?? [])].sort((a, b) => Number(b.id === id) - Number(a.id === id))
  return (
    <Screen title={t("plan.title")} pull={pull}>
      {plans.length ? (
        <View style={styles.list}>
          {plans.map((plan) => (
            <PlanCard key={plan.id} plan={plan} isFull />
          ))}
        </View>
      ) : data ? (
        <Empty icon={CalendarDays} title={t("plan.empty")}>
          {t("plan.emptyHint")}
        </Empty>
      ) : error ? (
        <Failed error={error} retry={refetch} />
      ) : (
        <Loading />
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({ list: { gap: 10 } })
