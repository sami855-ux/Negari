import { router } from "expo-router"
import { ClipboardList, Plus } from "lucide-react-native"
import { useState } from "react"
import { FlatList, RefreshControl, StyleSheet, View } from "react-native"
import { Empty, Failed, Loading } from "@/components/bits"
import { IconButton } from "@/components/button"
import { Chips } from "@/components/chips"
import { SearchField } from "@/components/field"
import { ReportCard } from "@/components/report-card"
import { Header, OfflineBar } from "@/components/screen"
import { query } from "@/lib/api"
import { useDebounced, usePages, usePull } from "@/lib/hooks"
import { type Key, useText } from "@/lib/i18n"
import { useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Report } from "@/lib/types"

const FILTERS: Record<string, { name: Key; status?: string }> = {
  all: { name: "reports.all" },
  open: { name: "reports.open", status: "PENDING,NEEDS_MORE_INFO,VERIFIED,IN_PROGRESS" },
  done: { name: "reports.done", status: "RESOLVED,REJECTED" },
}

export default function MyReports() {
  const { t } = useText()
  const tone = useTone()
  const [filter, setFilter] = useState("all")
  const [q, setQ] = useState("")
  const search = useDebounced(q.trim())
  const { rows, error, refetch, more } = usePages<Report>(`/reports${query({ status: FILTERS[filter].status, q: search })}`)
  const pull = usePull(refetch)
  const isFiltered = filter !== "all" || search !== ""
  return (
    <View style={styles.page}>
      <Header title={t("reports.mine")} right={<IconButton icon={Plus} label={t("home.report")} color={tone.base} size={25} onPress={() => router.push("/report/new")} />} />
      <OfflineBar />
      <FlatList
        data={rows}
        keyExtractor={({ id }) => id}
        renderItem={({ item }) => <ReportCard report={item} />}
        onEndReached={more}
        onEndReachedThreshold={0.6}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl {...pull} tintColor={tone.base} colors={[tone.base]} />}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.tools}>
            <SearchField value={q} onChangeText={setQ} placeholder={t("reports.search")} />
            <Chips value={filter} onChange={setFilter} options={Object.entries(FILTERS).map(([key, { name }]) => ({ key, name: t(name) }))} />
          </View>
        }
        ListEmptyComponent={
          rows ? (
            <Empty icon={ClipboardList} title={t(isFiltered ? "reports.empty" : "home.openEmpty")}>
              {t(isFiltered ? "reports.emptyHint" : "home.openEmptyHint")}
            </Empty>
          ) : error ? (
            <Failed error={error} retry={refetch} />
          ) : (
            <Loading count={4} height={136} />
          )
        }
      />
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  list: { width: "100%", maxWidth: 720, alignSelf: "center", gap: 11, paddingHorizontal: 20, paddingBottom: 32 },
  tools: { gap: 13, paddingTop: 4, paddingBottom: 6 },
})
