import { useIsFocused } from "expo-router"
import { LocateFixed } from "@/components/icons"
import { useEffect, useMemo, useState } from "react"
import { StyleSheet, View } from "react-native"
import Animated, { FadeInDown, FadeOutDown, LinearTransition } from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useDock } from "@/components/dock"
import { IconButton } from "@/components/button"
import { Chips } from "@/components/chips"
import { type Focus, Map, pointOf } from "@/components/map"
import { ReportRow } from "@/components/report-row"
import { OfflineBar } from "@/components/screen"
import { Text } from "@/components/text"
import { useList } from "@/lib/hooks"
import { type Key, useText } from "@/lib/i18n"
import { lastSpot } from "@/lib/location"
import { useMe } from "@/lib/session"
import { colors, float } from "@/lib/theme"
import type { Report, Spot, Status } from "@/lib/types"
import { useLocate } from "@/lib/use-locate"

const FILTERS: Record<string, { name: Key; statuses?: Status[] }> = {
  all: { name: "map.all" },
  waiting: { name: "status.PENDING", statuses: ["PENDING", "NEEDS_MORE_INFO"] },
  verified: { name: "status.VERIFIED", statuses: ["VERIFIED"] },
  progress: { name: "status.IN_PROGRESS", statuses: ["IN_PROGRESS"] },
  fixed: { name: "status.RESOLVED", statuses: ["RESOLVED"] },
}

export default function MapPage() {
  const { t } = useText()
  const { role } = useMe()
  const { top } = useSafeAreaInsets()
  const bottom = useDock()
  const isFocused = useIsFocused()
  const [filter, setFilter] = useState("all")
  const [chosen, setChosen] = useState<string | null>(null)
  const [here, setHere] = useState<Spot | null>(null)
  const [focus, setFocus] = useState<Focus | null>(null)
  const { locate, isFinding } = useLocate((spot) => {
    setHere(spot)
    setFocus({ ...spot, zoom: 16, animate: true })
  })
  const mine = useList<Report>("/reports?pageSize=100")
  const feed = useList<Report>(role === "CITIZEN" ? "/reports/feed?pageSize=100" : null)

  useEffect(() => {
    if (isFocused) lastSpot().then(setHere)
  }, [isFocused])

  const reports = useMemo(() => {
    const byId = new globalThis.Map([...(feed.data?.data ?? []), ...(mine.data?.data ?? [])].map((report) => [report.id, report]))
    return [...byId.values()].filter(({ status }) => status !== "REJECTED")
  }, [feed.data, mine.data])
  const shown = reports.filter(({ status }) => FILTERS[filter].statuses?.includes(status) ?? true)
  const picked = shown.find(({ id }) => id === chosen)

  return (
    <View style={styles.page}>
      <Map points={shown.map(pointOf)} chosen={chosen} onChoose={setChosen} me={here} focus={focus} />
      <View style={[styles.top, { paddingTop: top + 10 }]} pointerEvents="box-none">
        <OfflineBar />
        <Chips
          floating
          inset={16}
          value={filter}
          onChange={(key) => {
            setFilter(key)
            setChosen(null)
          }}
          options={Object.entries(FILTERS).map(([key, { name }]) => ({ key, name: t(name) }))}
        />
        {mine.data && !shown.length && (
          <View style={styles.empty}>
            <Text look="label">{t("map.empty")}</Text>
          </View>
        )}
      </View>
      <View style={[styles.bottom, { bottom: bottom - 8 }]} pointerEvents="box-none">
        <Animated.View layout={LinearTransition.duration(200)} style={styles.locate}>
          <IconButton look="float" icon={LocateFixed} label={t("location.mine")} onPress={() => locate()} disabled={isFinding} style={styles.button} />
        </Animated.View>
        {picked && (
          <Animated.View key={picked.id} entering={FadeInDown.duration(180)} exiting={FadeOutDown.duration(120)} style={styles.picked}>
            <ReportRow report={picked} />
          </Animated.View>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#eceff0" },
  top: { position: "absolute", top: 0, left: 16, right: 16 },
  empty: { alignSelf: "center", paddingHorizontal: 18, paddingVertical: 11, borderRadius: 22, backgroundColor: colors.white, boxShadow: float },
  bottom: { position: "absolute", left: 16, right: 16, gap: 12, maxWidth: 560 },
  locate: { alignSelf: "flex-end" },
  button: { width: 52, height: 52, borderRadius: 26 },
  picked: { paddingHorizontal: 14, borderRadius: 32, backgroundColor: colors.white, boxShadow: float },
})
