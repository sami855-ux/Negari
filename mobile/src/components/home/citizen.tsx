import { router } from "expo-router"
import { Camera, ChevronRight, Inbox, MapPinned } from "lucide-react-native"
import { useEffect, useState } from "react"
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native"
import { firstName } from "@/lib/format"
import { useList, usePull } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { query } from "@/lib/api"
import { lastSpot } from "@/lib/location"
import { useMe, useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Report, Spot } from "@/lib/types"
import { Card, Empty, Failed, Loading, Rise, SectionTitle } from "../bits"
import { Press } from "../press"
import { ReportCard } from "../report-card"
import { OfflineBar } from "../screen"
import { Text } from "../text"
import { Hero } from "./hero"
import { OutboxCard } from "./outbox-card"
import { PushCard } from "./push-card"

const needsMe = ({ status, confirmedAt }: Report) => status === "NEEDS_MORE_INFO" || (status === "RESOLVED" && !confirmedAt)

export const CitizenHome = () => {
  const { t } = useText()
  const me = useMe()
  const tone = useTone()
  const [here, setHere] = useState<Spot | null>(null)
  useEffect(() => {
    lastSpot().then(setHere)
  }, [])
  const mine = useList<Report>("/reports?pageSize=30")
  const feed = useList<Report>(`/reports/feed${query({ pageSize: 6, latitude: here?.latitude, longitude: here?.longitude, radius: here && 20_000 })}`)
  const pull = usePull(mine.refetch, feed.refetch)

  const waiting = mine.data?.data.filter(needsMe) ?? []
  const open = mine.data?.data.filter((report) => !needsMe(report) && !["RESOLVED", "REJECTED"].includes(report.status)) ?? []
  const others = feed.data?.data.filter(({ isMine }) => !isMine) ?? []

  return (
    <ScrollView showsVerticalScrollIndicator={false} refreshControl={<RefreshControl {...pull} tintColor={tone.base} colors={[tone.base]} />} contentContainerStyle={styles.page}>
      <Hero note={t("home.hello", { name: firstName(me.username) })} title={t("home.ask")}>
        <Press onPress={() => router.push("/report/new")} style={styles.report}>
          <View style={[styles.camera, { backgroundColor: tone.soft }]}>
            <Camera size={24} color={tone.base} />
          </View>
          <View style={styles.grow}>
            <Text look="strong">{t("home.report")}</Text>
            <Text look="small" color={colors.muted}>
              {t("home.reportHint")}
            </Text>
          </View>
          <ChevronRight size={22} color={colors.faint} />
        </Press>
      </Hero>
      <OfflineBar />
      <View style={styles.content}>
        <OutboxCard />
        {waiting.length > 0 && (
          <Rise style={[styles.waiting, { backgroundColor: tone.soft }]}>
            <Text look="heading" color={tone.deep}>
              {t("home.waiting")}
            </Text>
            {waiting.map((report) => (
              <ReportCard key={report.id} report={report} />
            ))}
          </Rise>
        )}
        <PushCard />
        <Rise order={1} style={styles.group}>
          <SectionTitle action={t("seeAll")} onPress={() => router.push("/reports")}>
            {t("home.open")}
          </SectionTitle>
          {mine.data ? (
            open.length ? (
              open.slice(0, 5).map((report) => <ReportCard key={report.id} report={report} />)
            ) : (
              <Card>
                <Empty icon={Inbox} title={t("home.openEmpty")}>
                  {t("home.openEmptyHint")}
                </Empty>
              </Card>
            )
          ) : mine.error ? (
            <Failed error={mine.error} retry={mine.refetch} />
          ) : (
            <Loading count={2} height={136} />
          )}
        </Rise>
        <Rise order={2} style={styles.group}>
          <SectionTitle action={t("tab.map")} onPress={() => router.push("/map")}>
            {t("home.neighbors")}
          </SectionTitle>
          {feed.data ? (
            others.length ? (
              others.map((report) => <ReportCard key={report.id} report={report} />)
            ) : (
              <Card>
                <Empty icon={MapPinned} title={t("home.neighborsEmpty")}>
                  {t("home.neighborsEmptyHint")}
                </Empty>
              </Card>
            )
          ) : feed.error ? (
            <Failed error={feed.error} retry={feed.refetch} />
          ) : (
            <Loading count={2} height={136} />
          )}
        </Rise>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { paddingBottom: 28 },
  grow: { flex: 1, gap: 2 },
  report: { flexDirection: "row", alignItems: "center", gap: 14, padding: 13, borderRadius: 18, backgroundColor: colors.white },
  camera: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  content: { width: "100%", maxWidth: 720, alignSelf: "center", gap: 22, paddingHorizontal: 20, paddingTop: 20 },
  group: { gap: 10 },
  waiting: { gap: 12, marginHorizontal: -8, padding: 14, borderRadius: 22 },
})
