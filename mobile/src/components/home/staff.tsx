import { useScrollToTop } from "expo-router"
import { SearchX } from "lucide-react-native"
import { useRef, useState } from "react"
import { FlatList, RefreshControl, StyleSheet, View } from "react-native"
import { query } from "@/lib/api"
import { useDebounced, useList, usePages, usePull } from "@/lib/hooks"
import { type Key, useText } from "@/lib/i18n"
import { useMe, useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Report } from "@/lib/types"
import { Empty, Failed, Loading } from "../bits"
import { Chips } from "../chips"
import { SearchField } from "../field"
import { Press } from "../press"
import { ReportCard } from "../report-card"
import { OfflineBar } from "../screen"
import { Text } from "../text"
import { Hero } from "./hero"
import { PushCard } from "./push-card"

type Filter = "review" | "noWorker" | "late" | "open" | "all"
const FILTERS: Record<Filter, { name: Key; ask: Record<string, string | boolean> }> = {
  review: { name: "reports.review", ask: { status: "PENDING", sort: "oldest" } },
  noWorker: { name: "reports.noWorker", ask: { status: "VERIFIED", unassigned: true, sort: "due" } },
  late: { name: "reports.late", ask: { overdue: true, sort: "due" } },
  open: { name: "reports.open", ask: { status: "PENDING,NEEDS_MORE_INFO,VERIFIED,IN_PROGRESS", sort: "due" } },
  all: { name: "reports.all", ask: {} },
}
const TILES: Filter[] = ["review", "noWorker", "late"]

const useCount = (filter: Filter) => useList<Report>(`/reports${query({ ...FILTERS[filter].ask, pageSize: 1 })}`).data?.meta.total

const Tile = ({ filter, isOn, onPress }: { filter: Filter; isOn: boolean; onPress: () => void }) => {
  const { t } = useText()
  const tone = useTone()
  const count = useCount(filter)
  return (
    <Press onPress={onPress} accessibilityState={{ selected: isOn }} style={[styles.tile, isOn && styles.tileOn]}>
      <Text look="title" color={isOn ? tone.deep : colors.white}>
        {count ?? "–"}
      </Text>
      <Text look="small" color={isOn ? tone.deep : colors.white} numberOfLines={2}>
        {t(FILTERS[filter].name)}
      </Text>
    </Press>
  )
}

export const StaffHome = () => {
  const { t } = useText()
  const me = useMe()
  const tone = useTone()
  const list = useRef<FlatList<Report>>(null)
  useScrollToTop(list)
  const [filter, setFilter] = useState<Filter>("review")
  const [q, setQ] = useState("")
  const search = useDebounced(q.trim())
  const { rows, error, refetch, more } = usePages<Report>(`/reports${query({ ...FILTERS[search ? "all" : filter].ask, q: search })}`)
  const pull = usePull(refetch)

  return (
    <FlatList
      ref={list}
      data={rows}
      keyExtractor={({ id }) => id}
      renderItem={({ item }) => (
        <View style={styles.item}>
          <ReportCard report={item} />
        </View>
      )}
      onEndReached={more}
      onEndReachedThreshold={0.6}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl {...pull} tintColor={tone.base} colors={[tone.base]} />}
      contentContainerStyle={styles.page}
      ListHeaderComponent={
        <>
          <Hero title={t("reports.title")} note={me.region?.name ?? t(`role.${me.role}`)}>
            <View style={styles.tiles}>
              {TILES.map((name) => (
                <Tile
                  key={name}
                  filter={name}
                  isOn={!search && filter === name}
                  onPress={() => {
                    setQ("")
                    setFilter(name)
                  }}
                />
              ))}
            </View>
          </Hero>
          <OfflineBar />
          <View style={styles.tools}>
            <PushCard />
            <SearchField value={q} onChangeText={setQ} placeholder={t("reports.search")} />
            {!search && (
              <Chips
                value={filter}
                onChange={(next) => setFilter(next as Filter)}
                options={(Object.keys(FILTERS) as Filter[]).map((key) => ({ key, name: t(FILTERS[key].name) }))}
              />
            )}
          </View>
        </>
      }
      ListEmptyComponent={
        <View style={styles.item}>
          {rows ? (
            <Empty icon={SearchX} title={t("reports.empty")}>
              {t("reports.emptyHint")}
            </Empty>
          ) : error ? (
            <Failed error={error} retry={refetch} />
          ) : (
            <Loading count={4} height={136} />
          )}
        </View>
      }
    />
  )
}

const styles = StyleSheet.create({
  page: { paddingBottom: 28 },
  tiles: { flexDirection: "row", gap: 9 },
  tile: { flex: 1, gap: 2, minHeight: 92, padding: 13, borderRadius: 17, backgroundColor: "rgba(255, 255, 255, 0.15)" },
  tileOn: { backgroundColor: colors.white },
  tools: { width: "100%", maxWidth: 720, alignSelf: "center", gap: 13, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 14 },
  item: { width: "100%", maxWidth: 720, alignSelf: "center", paddingHorizontal: 20, paddingBottom: 11 },
})
