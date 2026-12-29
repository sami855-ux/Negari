import { router, useLocalSearchParams } from "expo-router"
import { StatusBar } from "expo-status-bar"
import {
  ArrowLeft,
  BadgeCheck,
  Ban,
  Camera,
  Check,
  ChevronRight,
  CloudUpload,
  Combine,
  Ellipsis,
  EyeOff,
  HardHat,
  type LucideIcon,
  MapPin,
  MessageSquare,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Smartphone,
  ThumbsUp,
  Trash2,
  Undo2,
  UsersRound,
} from "@/components/icons"
import { createElement, useState } from "react"
import { Linking, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native"
import Animated, { FadeIn, FadeOut } from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Badge, Empty, Failed, Loading, Section, SeverityTag, Skeleton, StatusTag, categoryIcon } from "@/components/bits"
import { Button, IconButton, Icons } from "@/components/button"
import { StillMap } from "@/components/map"
import { PhotoViewer, type Viewing } from "@/components/photos"
import { Press } from "@/components/press"
import { Hero, SHEET, heroHeight } from "@/components/report/hero"
import { Costs } from "@/components/report/costs"
import { Now } from "@/components/report/now"
import { People } from "@/components/report/people"
import { ExactPlace } from "@/components/report/place"
import { Result } from "@/components/report/result"
import { Similar } from "@/components/report/similar"
import { mainStep, stepName, stepsOf, useGo, useWaiting } from "@/components/report/steps"
import { Footer, OfflineBar, Screen, goBack } from "@/components/screen"
import { Confirm, Sheet, SheetItem } from "@/components/sheet"
import { Text } from "@/components/text"
import { Trail } from "@/components/trail"
import { ApiError } from "@/lib/api"
import { beyondTitle } from "@/lib/draft"
import { ago, categoryName, place } from "@/lib/format"
import { useConfig, usePull, useSend } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { openDirections, shareReport } from "@/lib/links"
import { useReport } from "@/lib/reports"
import { useMe, useTone } from "@/lib/session"
import { colors, float, pinFill } from "@/lib/theme"
import type { Report, Step } from "@/lib/types"

const ICONS: Partial<Record<Step, LucideIcon>> = {
  verify: BadgeCheck,
  resume: Play,
  start: Play,
  resolve: Check,
  assign: HardHat,
  progress: Camera,
  hold: Pause,
  "request-info": MessageSquare,
  reassign: UsersRound,
  "hand-back": Undo2,
  reopen: RotateCcw,
  reject: Ban,
}

const Steps = ({ report }: { report: Report }) => {
  const { t } = useText()
  const me = useMe()
  const { go, isBusy } = useGo(report)
  const [isOpen, setIsOpen] = useState(false)
  const steps = stepsOf(report)
  const main = mainStep(report, me)
  const lead = main ?? (["resume", "assign"] as const).find((step) => steps.includes(step)) ?? steps[0]
  const others = steps.filter((step) => step !== lead)
  return (
    <>
      <View style={styles.actions}>
        {others.length === 1 && (
          <Button look="plain" onPress={() => go(others[0])} style={styles.action}>
            {t(stepName(others[0], report))}
          </Button>
        )}
        <Button look={lead === "answer-alert" ? "danger" : main ? "primary" : "plain"} busy={isBusy} onPress={() => go(lead)} style={styles.action}>
          {t(stepName(lead, report))}
        </Button>
        {others.length > 1 && <IconButton look="fill" icon={Ellipsis} label={t("more")} onPress={() => setIsOpen(true)} style={styles.more} />}
      </View>
      <Sheet open={isOpen} onClose={() => setIsOpen(false)}>
        <View>
          {others.map((step) => (
            <SheetItem
              key={step}
              icon={ICONS[step]}
              danger={step === "reject"}
              onPress={() => {
                setIsOpen(false)
                go(step)
              }}
            >
              {t(stepName(step, report))}
            </SheetItem>
          ))}
        </View>
      </Sheet>
    </>
  )
}

const Support = ({ report }: { report: Report }) => {
  const { t } = useText()
  const { send, isPending } = useSend({ done: report.isSupported ? undefined : t("detail.supportThanks"), refresh: ["/reports"] })
  return (
    <Button
      look={report.isSupported ? "plain" : "primary"}
      icon={ThumbsUp}
      busy={isPending}
      onPress={() => send({ path: `/reports/${report.id}/support`, method: report.isSupported ? "DELETE" : "PUT" })}
    >
      {t(report.isSupported ? "detail.supported" : "detail.support")}
    </Button>
  )
}

const Remove = ({ report, open, onClose }: { report: Report; open: boolean; onClose: () => void }) => {
  const { t } = useText()
  const { send, isPending } = useSend({
    done: t("detail.withdrawn"),
    onDone: () => {
      onClose()
      goBack()
    },
    refresh: ["/reports?", "/reports/feed"],
  })
  return (
    <Confirm
      open={open}
      onClose={onClose}
      danger
      busy={isPending}
      title={t("detail.withdrawAsk")}
      hint={t("detail.withdrawHint")}
      action={t("remove")}
      onConfirm={() => send({ path: `/reports/${report.id}`, method: "DELETE" })}
    />
  )
}

const Where = ({ report }: { report: Report }) => {
  const { t } = useText()
  const { location, images, status } = report
  const address = (
    <View style={styles.address}>
      <Text look="strong" style={styles.grow} numberOfLines={2}>
        {place(report)}
      </Text>
      <Button small look="light" icon={Navigation} onPress={() => openDirections(location)}>
        {t("detail.directions")}
      </Button>
    </View>
  )
  if (!images.length) return <View style={styles.place}>{address}</View>
  return (
    <View style={styles.place}>
      <View style={styles.map}>
        <StillMap spot={location} fill={pinFill(status)} />
      </View>
      {address}
    </View>
  )
}

/** How the report came in, when that says something about it. */
const Origin = ({ report }: { report: Report }) => {
  const { t, tn } = useText()
  const { channel, joinedCount = 0, isApproximate } = report
  const facts: [LucideIcon, string][] = []
  if (joinedCount > 0) facts.push([Combine, tn("detail.joinedCount", joinedCount)])
  if (channel && channel !== "APP") facts.push([Smartphone, t(`detail.channel.${channel}`)])
  if (isApproximate) facts.push([MapPin, t("detail.approximate")])
  return facts.map(([Icon, text]) => (
    <View key={text} style={styles.fact}>
      <Icon size={17} color={colors.ink} strokeWidth={2} />
      <Text look="label">{text}</Text>
    </View>
  ))
}

const Detail = ({ report, pull }: { report: Report; pull: { refreshing: boolean; onRefresh: () => void } }) => {
  const { t, tn } = useText()
  const tone = useTone()
  const config = useConfig()
  const isWaiting = useWaiting(report.id)
  const { top, bottom } = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const [viewing, setViewing] = useState<Viewing>(null)
  const [menu, setMenu] = useState<"open" | "remove" | "place" | null>(null)
  const [isPast, setIsPast] = useState(false)
  const { actions = [], images, video, category } = report
  const canRemove = actions.includes("delete") || actions.includes("withdraw")
  const canPlace = report.isApproximate && actions.includes("edit")
  const canSeparate = actions.includes("separate")
  const hasMenu = canRemove || canPlace || canSeparate
  const separate = useSend({ done: t("do.separate.done"), refresh: ["/reports"] })
  const footer = isWaiting ? "waiting" : stepsOf(report).length ? "steps" : actions.includes("support") ? "support" : null
  const words = beyondTitle(report)
  const end = heroHeight(report, width, height) - SHEET - top - 60

  return (
    <View style={styles.page}>
      <StatusBar style={images.length && !isPast ? "light" : "dark"} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={({ nativeEvent }) => setIsPast(nativeEvent.contentOffset.y > end)}
        refreshControl={<RefreshControl {...pull} tintColor={tone.base} colors={[tone.base]} progressViewOffset={top} />}
        contentContainerStyle={{ paddingBottom: footer ? 24 : bottom + 32 }}
      >
        <Hero report={report} onOpen={setViewing} />
        <View style={styles.sheet}>
          <View style={styles.titles}>
            <Text look="title" accessibilityRole="header">
              {report.title}
            </Text>
            <View style={styles.facts}>
              <StatusTag status={report.status} isHeld={Boolean(report.hold)} />
              <SeverityTag severity={report.severity} />
              <Text look="small" color={colors.muted}>
                {report.code}
              </Text>
            </View>
          </View>

          <Now report={report} />
          <Result report={report} onOpen={setViewing} />

          <View style={styles.group}>
            {words !== "" && <Text selectable>{words}</Text>}
            <View style={styles.facts}>
              {category && (
                <View style={styles.fact}>
                  {createElement(categoryIcon(category), { size: 18, color: colors.ink, strokeWidth: 2 })}
                  <Text look="label">{categoryName(category)}</Text>
                </View>
              )}
              {report.supportCount > 0 && (
                <View style={styles.fact}>
                  <ThumbsUp size={17} color={colors.ink} strokeWidth={2} />
                  <Text look="label">{tn("detail.neighbors", report.supportCount)}</Text>
                </View>
              )}
              <Origin report={report} />
              {report.isAnonymous && report.isMine && (
                <View style={styles.fact}>
                  <EyeOff size={17} color={colors.ink} strokeWidth={2} />
                  <Text look="label">{t("report.anonymous")}</Text>
                </View>
              )}
              <Text look="small" color={colors.muted}>
                {ago(report.createdAt)}
              </Text>
            </View>
            {video && (
              <Button small look="plain" icon={Play} onPress={() => Linking.openURL(video).catch(() => {})} style={styles.start}>
                {t("detail.video")}
              </Button>
            )}
          </View>

          <Where report={report} />
          <Similar report={report} />
          <Costs report={report} />

          <Section title={t("detail.history")} style={styles.group}>
            <Trail report={report} onPhoto={(photos, index) => setViewing({ images: photos, index })} />
          </Section>

          {report.reporter !== undefined && (
            <Section title={t("detail.people")}>
              <People report={report} />
              <Press depth={0.985} onPress={() => router.push({ pathname: "/report/[id]/comments", params: { id: report.id } })} style={styles.comments}>
                <MessageSquare size={21} color={colors.ink} />
                <Text look="strong" style={styles.grow}>
                  {t("detail.comments")}
                </Text>
                <Badge count={report.commentCount ?? 0} color={tone.base} />
                <ChevronRight size={20} color={colors.faint} />
              </Press>
            </Section>
          )}
        </View>
      </ScrollView>

      {isPast && (
        <Animated.View entering={FadeIn.duration(120)} exiting={FadeOut.duration(120)} style={[styles.bar, { height: top + 60, paddingTop: top, paddingRight: hasMenu ? 130 : 78 }]}>
          <Text look="strong" numberOfLines={1}>
            {report.title}
          </Text>
        </Animated.View>
      )}
      <View style={[styles.top, { top: top + 8 }]} pointerEvents="box-none">
        <IconButton look={isPast ? "fill" : "float"} icon={ArrowLeft} label={t("back")} onPress={goBack} />
        <Icons>
          <IconButton look={isPast ? "fill" : "float"} icon={Share2} label={t("detail.share")} size={19} onPress={() => shareReport(report, config?.webUrl)} />
          {hasMenu && <IconButton look={isPast ? "fill" : "float"} icon={Ellipsis} label={t("more")} onPress={() => setMenu("open")} />}
        </Icons>
      </View>
      <View style={[styles.offline, { top: top + 60 }]} pointerEvents="none">
        <OfflineBar />
      </View>

      {footer && (
        <Footer>
          {footer === "waiting" ? (
            <View style={styles.waiting}>
              <CloudUpload size={22} color={colors.ink} />
              <View style={styles.grow}>
                <Text look="strong">{t("offline.title")}</Text>
                <Text look="small" color={colors.muted}>
                  {t("offline.kept")}
                </Text>
              </View>
            </View>
          ) : footer === "steps" ? (
            <Steps report={report} />
          ) : (
            <Support report={report} />
          )}
        </Footer>
      )}

      <PhotoViewer viewing={viewing} onClose={() => setViewing(null)} />
      <Sheet open={menu === "open"} onClose={() => setMenu(null)}>
        {canPlace && (
          <SheetItem icon={MapPin} onPress={() => setMenu("place")}>
            {t("detail.exact")}
          </SheetItem>
        )}
        {canSeparate && (
          <SheetItem
            icon={Undo2}
            onPress={() => {
              setMenu(null)
              separate.send({ path: `/reports/${report.id}/separate` })
            }}
          >
            {t("do.separate")}
          </SheetItem>
        )}
        {canRemove && (
          <SheetItem icon={Trash2} danger onPress={() => setMenu("remove")}>
            {t(report.isMine ? "detail.withdraw" : "detail.removeReport")}
          </SheetItem>
        )}
      </Sheet>
      {canPlace && <ExactPlace report={report} open={menu === "place"} onClose={() => setMenu(null)} />}
      <Remove report={report} open={menu === "remove"} onClose={() => setMenu(null)} />
    </View>
  )
}

export default function ReportPage() {
  const { t } = useText()
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data, error, refetch } = useReport(id)
  const pull = usePull(refetch)
  const isGone = error instanceof ApiError && error.status === 404
  if (data && !isGone) return <Detail report={data} pull={pull} />
  return (
    <Screen>
      {isGone ? (
        <Empty icon={EyeOff} title={t("detail.gone")}>
          {t("detail.goneHint")}
        </Empty>
      ) : error ? (
        <Failed error={error} retry={refetch} />
      ) : (
        <>
          <Skeleton height={260} style={styles.loading} />
          <Loading count={2} />
        </>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.white },
  grow: { flex: 1 },
  loading: { borderRadius: 30 },
  sheet: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    gap: 28,
    marginTop: -SHEET,
    paddingTop: 26,
    paddingHorizontal: 20,
    borderTopLeftRadius: SHEET,
    borderTopRightRadius: SHEET,
    backgroundColor: colors.white,
  },
  titles: { gap: 10 },
  facts: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 18, rowGap: 9 },
  fact: { flexDirection: "row", alignItems: "center", gap: 8 },
  group: { gap: 14 },
  start: { alignSelf: "flex-start" },
  place: { borderRadius: 30, overflow: "hidden", backgroundColor: colors.fill },
  map: { height: 158 },
  address: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 72, paddingLeft: 20, paddingRight: 14, paddingVertical: 14 },
  comments: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: 14, marginTop: 14, paddingHorizontal: 20, borderRadius: 30, backgroundColor: colors.fill },
  bar: { position: "absolute", top: 0, left: 0, right: 0, justifyContent: "center", paddingLeft: 78, backgroundColor: colors.white, boxShadow: float },
  top: { position: "absolute", left: 20, right: 20, flexDirection: "row", justifyContent: "space-between" },
  offline: { position: "absolute", left: 0, right: 0 },
  actions: { flexDirection: "row", alignItems: "center", gap: 8 },
  action: { flex: 1, paddingHorizontal: 12 },
  more: { width: 56, height: 56, borderRadius: 28 },
  waiting: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 56 },
})
