import { Image } from "expo-image"
import { router, useLocalSearchParams } from "expo-router"
import { ChevronRight, CloudUpload, Ellipsis, EyeOff, MessageSquare, Navigation, Play, Share2, ThumbsUp, Trash2 } from "lucide-react-native"
import { useState } from "react"
import { Linking, StyleSheet, View } from "react-native"
import { Badge, Card, CategoryMark, Empty, Failed, Loading, Rise, SeverityTag, Skeleton, Stars, StatusTag } from "@/components/bits"
import { Button, IconButton } from "@/components/button"
import { Map, pointOf } from "@/components/map"
import { PhotoViewer, type Viewing } from "@/components/photos"
import { Press } from "@/components/press"
import { Gallery } from "@/components/report/gallery"
import { People } from "@/components/report/people"
import { type Step, mainStep, nextLine, stepName, stepsOf, useStep, useWaiting } from "@/components/report/steps"
import { Screen, goBack } from "@/components/screen"
import { Confirm, Sheet, SheetItem } from "@/components/sheet"
import { Text } from "@/components/text"
import { Trail, TrailSteps } from "@/components/trail"
import { ApiError } from "@/lib/api"
import { ago, categoryName, dateTime, place } from "@/lib/format"
import { useConfig, useGet, usePull, useSend } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { openDirections, shareReport } from "@/lib/links"
import { useMe, useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Report } from "@/lib/types"

const Steps = ({ report }: { report: Report }) => {
  const { t } = useText()
  const me = useMe()
  const { take, isBusy } = useStep(report)
  const [isOpen, setIsOpen] = useState(false)
  const steps = stepsOf(report)
  const main = mainStep(report, me)
  const lead = main ?? (steps.includes("assign") ? "assign" : steps[0])
  const others = steps.filter((step) => step !== lead)
  const go = (step: Step) => {
    setIsOpen(false)
    if (step === "start") take("start")
    else router.push({ pathname: "/report/[id]/[action]", params: { id: report.id, action: step } })
  }
  return (
    <>
      <View style={styles.actions}>
        {others.length === 1 && (
          <Button look="plain" onPress={() => go(others[0])} style={styles.action}>
            {t(stepName(others[0], report))}
          </Button>
        )}
        <Button look={main ? "primary" : "plain"} busy={isBusy} onPress={() => go(lead)} style={styles.action}>
          {t(stepName(lead, report))}
        </Button>
        {others.length > 1 && <IconButton icon={Ellipsis} label={t("more")} onPress={() => setIsOpen(true)} style={styles.more} />}
      </View>
      <Sheet open={isOpen} onClose={() => setIsOpen(false)}>
        <View>
          {others.map((step) => (
            <SheetItem key={step} onPress={() => go(step)} danger={step === "reject"}>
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

const Result = ({ report, onOpen }: { report: Report; onOpen: (viewing: Viewing) => void }) => {
  const { t } = useText()
  const { resolutionImages: images, resolutionNote, feedback } = report
  return (
    <Card style={styles.group}>
      <Text look="heading">{t("detail.result")}</Text>
      {images.length > 0 && (
        <View style={styles.results}>
          {images.map((image, index) => (
            <Press key={image} onPress={() => onOpen({ images, index })} accessibilityLabel={t("photo.view")} style={images.length === 1 ? styles.wide : styles.half}>
              <Image source={image} style={styles.result} contentFit="cover" transition={180} />
            </Press>
          ))}
        </View>
      )}
      {resolutionNote && <Text>{resolutionNote}</Text>}
      {feedback && (
        <View style={styles.feedback}>
          <Stars value={feedback.rating} />
          {feedback.comment && <Text>{feedback.comment}</Text>}
          {feedback.reply && (
            <View style={styles.reply}>
              <Text look="small" color={colors.muted}>
                {t("detail.reply")}
              </Text>
              <Text>{feedback.reply}</Text>
            </View>
          )}
        </View>
      )}
    </Card>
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

const Detail = ({ report, pull }: { report: Report; pull: { refreshing: boolean; onRefresh: () => void } }) => {
  const { t, tn } = useText()
  const me = useMe()
  const tone = useTone()
  const config = useConfig()
  const isWaiting = useWaiting(report.id)
  const [viewing, setViewing] = useState<Viewing>(null)
  const [menu, setMenu] = useState<"open" | "remove" | null>(null)
  const { actions = [], location, images, video } = report
  const isInvolved = report.reporter !== undefined
  const canRemove = actions.includes("delete") || actions.includes("withdraw")
  const hasSteps = stepsOf(report).length > 0
  const canSupport = actions.includes("support")
  const hasResult = Boolean(report.resolutionNote || report.resolutionImages.length || report.feedback)
  const isOpen = !["RESOLVED", "REJECTED"].includes(report.status)

  return (
    <Screen
      pull={pull}
      title={report.code}
      right={
        <>
          <IconButton icon={Share2} label={t("detail.share")} size={20} onPress={() => shareReport(report, config?.webUrl)} />
          {canRemove && <IconButton icon={Ellipsis} label={t("more")} onPress={() => setMenu("open")} />}
        </>
      }
      footer={
        isWaiting ? (
          <View style={styles.waiting}>
            <CloudUpload size={20} color={colors.muted} />
            <View style={styles.grow}>
              <Text look="strong">{t("offline.title")}</Text>
              <Text look="small" color={colors.muted}>
                {t("offline.kept")}
              </Text>
            </View>
          </View>
        ) : hasSteps ? (
          <Steps report={report} />
        ) : canSupport ? (
          <Support report={report} />
        ) : undefined
      }
    >
      {images.length > 0 && <Gallery images={images} onOpen={setViewing} />}

      <View style={styles.titles}>
        <Text look="title" accessibilityRole="header">
          {report.title}
        </Text>
        <View style={styles.tags}>
          <StatusTag status={report.status} />
          <SeverityTag severity={report.severity} />
        </View>
      </View>

      <Rise>
        <Card style={styles.group}>
          <TrailSteps report={report} />
          <Text color={colors.muted}>{t(nextLine(report, me))}</Text>
          {report.status === "REJECTED" && report.rejectionReason && <Text>{report.rejectionReason}</Text>}
          {report.dueAt && isOpen && (
            <Text look="small" color={report.isOverdue ? colors.danger : colors.muted}>
              {t(report.isOverdue ? "detail.wasDue" : "detail.due", { date: dateTime(report.dueAt) })}
            </Text>
          )}
        </Card>
      </Rise>

      {hasResult && (
        <Rise order={1}>
          <Result report={report} onOpen={setViewing} />
        </Rise>
      )}

      <Rise order={1} style={styles.group}>
        <Text selectable>{report.description}</Text>
        <View style={styles.facts}>
          {report.category && (
            <View style={styles.fact}>
              <CategoryMark category={report.category} size={28} />
              <Text look="label">{categoryName(report.category)}</Text>
            </View>
          )}
          <Text look="small" color={colors.muted}>
            {ago(report.createdAt)}
          </Text>
        </View>
        {report.supportCount > 0 && (
          <View style={styles.fact}>
            <ThumbsUp size={16} color={tone.base} />
            <Text look="label" color={tone.deep}>
              {tn("detail.neighbors", report.supportCount)}
            </Text>
          </View>
        )}
        {report.isAnonymous && report.isMine && (
          <View style={styles.fact}>
            <EyeOff size={16} color={colors.muted} />
            <Text look="small" color={colors.muted}>
              {t("report.anonymous")}
            </Text>
          </View>
        )}
        {video && (
          <Button small look="plain" icon={Play} onPress={() => Linking.openURL(video).catch(() => {})} style={styles.start}>
            {t("detail.video")}
          </Button>
        )}
      </Rise>

      <Rise order={2}>
        <View style={styles.place}>
          <View style={styles.map} pointerEvents="none">
            <Map points={[pointOf(report)]} focus={{ latitude: location.latitude, longitude: location.longitude, zoom: 16 }} interactive={false} />
          </View>
          <View style={styles.address}>
            <Text look="strong" style={styles.grow} numberOfLines={2}>
              {place(report)}
            </Text>
            <Button small look="plain" icon={Navigation} onPress={() => openDirections(location)}>
              {t("detail.directions")}
            </Button>
          </View>
        </View>
      </Rise>

      {isInvolved && (
        <Rise order={3} style={styles.section}>
          <Text look="heading">{t("detail.people")}</Text>
          <People report={report} />
          <Press onPress={() => router.push({ pathname: "/report/[id]/comments", params: { id: report.id } })} style={styles.comments}>
            <MessageSquare size={21} color={colors.ink} />
            <Text look="strong" style={styles.grow}>
              {t("detail.comments")}
            </Text>
            <Badge count={report.commentCount ?? 0} color={tone.base} />
            <ChevronRight size={20} color={colors.faint} />
          </Press>
        </Rise>
      )}

      {Boolean(report.trail?.length) && (
        <View style={styles.section}>
          <Text look="heading">{t("detail.history")}</Text>
          <Card>
            <Trail events={report.trail!} onPhoto={(photos, index) => setViewing({ images: photos, index })} />
          </Card>
        </View>
      )}

      <PhotoViewer viewing={viewing} onClose={() => setViewing(null)} />
      <Sheet open={menu === "open"} onClose={() => setMenu(null)}>
        <SheetItem icon={Trash2} danger onPress={() => setMenu("remove")}>
          {t(report.isMine ? "detail.withdraw" : "detail.removeReport")}
        </SheetItem>
      </Sheet>
      <Remove report={report} open={menu === "remove"} onClose={() => setMenu(null)} />
    </Screen>
  )
}

export default function ReportPage() {
  const { t } = useText()
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data, error, refetch } = useGet<Report>(`/reports/${id}`)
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
          <Skeleton height={236} />
          <Loading count={2} height={110} />
        </>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  actions: { flexDirection: "row", alignItems: "center", gap: 10 },
  action: { flex: 1, paddingHorizontal: 10 },
  more: { width: 52, height: 52, borderRadius: 14, borderWidth: 1, borderColor: colors.line },
  waiting: { flexDirection: "row", alignItems: "center", gap: 13, minHeight: 48 },
  titles: { gap: 10 },
  tags: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 18, rowGap: 6 },
  group: { gap: 12 },
  section: { gap: 10 },
  facts: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 },
  fact: { flexDirection: "row", alignItems: "center", gap: 9 },
  start: { alignSelf: "flex-start" },
  results: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  wide: { width: "100%" },
  half: { flexBasis: "47%", flexGrow: 1 },
  result: { width: "100%", height: 150, borderRadius: 14, backgroundColor: colors.wash },
  feedback: { gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  reply: { gap: 2, padding: 12, borderRadius: 12, backgroundColor: colors.wash },
  place: { borderWidth: 1, borderColor: colors.line, borderRadius: 18, overflow: "hidden", backgroundColor: colors.white },
  map: { height: 158 },
  address: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  comments: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: 13, paddingHorizontal: 18, borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: colors.white },
})
