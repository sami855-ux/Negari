import { router } from "expo-router"
import { useEffect, useState } from "react"
import { query } from "@/lib/api"
import { firstName } from "@/lib/format"
import { useGet, useList, usePull } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { lastSpot } from "@/lib/location"
import { useMe } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Plan, Report, Spot } from "@/lib/types"
import { Failed, Loading, Section } from "../bits"
import { PlanCard } from "../plan"
import { ReportRow } from "../report-row"
import { OfflineBar, TabPage, TabTitle } from "../screen"
import { Text } from "../text"
import { AskCard } from "./ask-card"
import { Neighbors } from "./neighbors"
import { OutboxCard } from "./outbox-card"
import { PushCard } from "./push-card"
import { StartReport } from "./start"

const needsMe = ({ status, confirmedAt }: Report) => status === "NEEDS_MORE_INFO" || (status === "RESOLVED" && !confirmedAt)

export const CitizenHome = () => {
  const { t } = useText()
  const me = useMe()
  const [here, setHere] = useState<Spot | null>(null)
  useEffect(() => {
    lastSpot().then(setHere)
  }, [])
  const mine = useList<Report>("/reports?pageSize=30")
  const feed = useList<Report>(`/reports/feed${query({ pageSize: 8, latitude: here?.latitude, longitude: here?.longitude, radius: here && 20_000 })}`)
  const plans = useGet<Plan[]>("/public/plans")
  const pull = usePull(mine.refetch, feed.refetch, plans.refetch)

  const waiting = mine.data?.data.filter(needsMe) ?? []
  const open = mine.data?.data.filter((report) => !needsMe(report) && !["RESOLVED", "REJECTED"].includes(report.status)) ?? []
  const isNear = ({ region }: Plan) => Boolean(region) && region?.id === me.region?.id
  const planned = [...(plans.data ?? [])].sort((a, b) => Number(isNear(b)) - Number(isNear(a))).slice(0, 2)
  const others = feed.data?.data.filter(({ isMine }) => !isMine) ?? []

  return (
    <TabPage pull={pull}>
      <TabTitle note={t("home.hello", { name: firstName(me.username) })} title={t("home.ask")} />
      <OfflineBar />
      <StartReport />
      <OutboxCard />
      {waiting.length > 0 && (
        <Section title={t("home.waiting")} style={{ gap: 10 }}>
          {waiting.map((report) => (
            <AskCard key={report.id} report={report} />
          ))}
        </Section>
      )}
      <PushCard />
      <Section title={t("home.open")} action={t("seeAll")} onPress={() => router.push("/reports")}>
        {mine.data ? (
          open.length ? (
            open.slice(0, 5).map((report) => <ReportRow key={report.id} report={report} />)
          ) : (
            <Text color={colors.muted}>{t("home.openEmptyHint")}</Text>
          )
        ) : mine.error ? (
          <Failed error={mine.error} retry={mine.refetch} />
        ) : (
          <Loading count={2} />
        )}
      </Section>
      {planned.length > 0 && (
        <Section title={t("plan.title")} action={t("seeAll")} onPress={() => router.push("/planned")} style={{ gap: 10 }}>
          {planned.map((plan) => (
            <PlanCard key={plan.id} plan={plan} />
          ))}
        </Section>
      )}
      {(others.length > 0 || !feed.data) && (
        <Section title={t("home.neighbors")} action={t("tab.map")} onPress={() => router.push("/map")}>
          {feed.data ? <Neighbors reports={others} /> : feed.error ? <Failed error={feed.error} retry={feed.refetch} /> : <Loading count={2} />}
        </Section>
      )}
    </TabPage>
  )
}
