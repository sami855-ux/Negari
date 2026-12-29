import { useScrollToTop } from "expo-router"
import { SearchX } from "@/components/icons"
import { useRef, useState } from "react"
import { FlatList, StyleSheet, View } from "react-native"
import { query } from "@/lib/api"
import { useDebounced, useList, usePages, usePull } from "@/lib/hooks"
import { type Key, useText } from "@/lib/i18n"
import { useMe } from "@/lib/session"
import type { Report } from "@/lib/types"
import { Empty, Failed, Loading } from "../bits"
import { Chips } from "../chips"
import { SearchField } from "../field"
import { ReportRow } from "../report-row"
import { OfflineBar, TabFrame, TabTitle, useTabPage } from "../screen"
import { Alerts } from "./alerts"
import { PushCard } from "./push-card"

type Filter = "review" | "noWorker" | "late" | "held" | "open" | "all"
const FILTERS: Record<Filter, { name: Key; ask: Record<string, string | boolean> }> = {
  review: { name: "reports.review", ask: { status: "PENDING", sort: "oldest" } },
  noWorker: { name: "reports.noWorker", ask: { status: "VERIFIED", unassigned: true, sort: "due" } },
  late: { name: "reports.late", ask: { overdue: true, sort: "due" } },
  held: { name: "reports.held", ask: { held: true, status: "PENDING,NEEDS_MORE_INFO,VERIFIED,IN_PROGRESS", sort: "oldest" } },
  open: { name: "reports.open", ask: { status: "PENDING,NEEDS_MORE_INFO,VERIFIED,IN_PROGRESS", sort: "due" } },
  all: { name: "reports.all", ask: {} },
}

const useCount = (filter: Filter) => useList<Report>(`/reports${query({ ...FILTERS[filter].ask, pageSize: 1 })}`).data?.meta.total

export const StaffHome = () => {
  const { t } = useText()
  const me = useMe()
  const list = useRef<FlatList<Report>>(null)
  useScrollToTop(list)
  const [filter, setFilter] = useState<Filter>("review")
  const [q, setQ] = useState("")
  const search = useDebounced(q.trim())
  const { rows, error, refetch, more } = usePages<Report>(`/reports${query({ ...FILTERS[search ? "all" : filter].ask, q: search })}`)
  const counts: Partial<Record<Filter, number>> = { review: useCount("review"), noWorker: useCount("noWorker"), late: useCount("late"), held: useCount("held"), open: useCount("open") }
  const page = useTabPage(usePull(refetch))

  return (
    <TabFrame>
      <FlatList
        ref={list}
        {...page}
        data={rows}
        keyExtractor={({ id }) => id}
        renderItem={({ item }) => <ReportRow report={item} />}
        onEndReached={more}
        onEndReachedThreshold={0.6}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponentStyle={styles.tools}
        ListHeaderComponent={
          <>
            <TabTitle title={t("reports.title")} note={me.region?.name ?? t(`role.${me.role}`)} />
            <OfflineBar />
            <Alerts />
            <SearchField value={q} onChangeText={setQ} placeholder={t("reports.search")} />
            {!search && (
              <Chips
                value={filter}
                onChange={(next) => setFilter(next as Filter)}
                options={(Object.keys(FILTERS) as Filter[]).map((key) => ({ key, name: t(FILTERS[key].name), count: counts[key] }))}
              />
            )}
            <PushCard />
          </>
        }
        ListEmptyComponent={
          <View>
            {rows ? (
              <Empty icon={SearchX} title={t("reports.empty")}>
                {t("reports.emptyHint")}
              </Empty>
            ) : error ? (
              <Failed error={error} retry={refetch} />
            ) : (
              <Loading />
            )}
          </View>
        }
      />
    </TabFrame>
  )
}

const styles = StyleSheet.create({
  tools: { gap: 18, paddingBottom: 10 },
})
