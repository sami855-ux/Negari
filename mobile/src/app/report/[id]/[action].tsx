import { useLocalSearchParams } from "expo-router"
import { useEffect, useEffectEvent, useRef, useState } from "react"
import { Share, StyleSheet, View } from "react-native"
import { Failed, Loading, Stars } from "@/components/bits"
import { Button } from "@/components/button"
import { Chips } from "@/components/chips"
import { Days, dayAfter } from "@/components/days"
import { Field } from "@/components/field"
import { CircleCheck, Share2 } from "@/components/icons"
import { Kinds } from "@/components/kinds"
import { PhotoPicker } from "@/components/photos"
import { type Taker, Takers, Workers } from "@/components/report/colleagues"
import { CostForm, costValues, emptyCost, isCostReady } from "@/components/report/cost-form"
import { Here } from "@/components/report/proof"
import { type FormAction, stepName, useStep } from "@/components/report/steps"
import { Header, Screen, type ScrollPage, goBack } from "@/components/screen"
import { Text } from "@/components/text"
import { useSend } from "@/lib/hooks"
import { type Key, useText } from "@/lib/i18n"
import { MOST_PHOTOS, lostFiles } from "@/lib/photos"
import { useReport } from "@/lib/reports"
import { useMe, useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { HoldReason, Photo, Position, Report, Severity } from "@/lib/types"
import { useLocate } from "@/lib/use-locate"
import { usePicker } from "@/lib/use-picker"

const SEVERITIES: Severity[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]
const REASONS: HoldReason[] = ["PARTS", "WEATHER", "ACCESS", "OTHER_CREW", "SAFETY", "OTHER"]
const HINTS: Partial<Record<FormAction, Key>> = {
  verify: "do.verify.hint",
  resolve: "do.resolve.hint",
  progress: "do.progress.hint",
  reopen: "do.reopen.hint",
  reject: "do.reject.hint",
  hold: "do.hold.hint",
  "hand-back": "do.hand-back.hint",
  cost: "do.cost.hint",
}
const WITH_PHOTOS: FormAction[] = ["resolve", "progress", "provide-info"]
const FREE_NOTE: FormAction[] = ["assign", "reassign", "confirm"]
const WITHOUT_NOTE: FormAction[] = ["verify", "cost"]

const Intro = ({ title, hint, about }: { title: string; hint?: string; about?: string }) => (
  <View style={styles.intro}>
    <Text look="title" accessibilityRole="header">
      {title}
    </Text>
    {about && <Text color={colors.muted}>{about}</Text>}
    {hint && <Text color={colors.muted}>{hint}</Text>}
  </View>
)

/** A partner has no account here. The link is all they need. */
const SentOut = ({ name, link }: { name: string; link: string }) => {
  const { t } = useText()
  const tone = useTone()
  return (
    <Screen
      header={<Header close onBack={goBack} />}
      footer={
        <>
          <Button look="plain" onPress={goBack}>
            {t("report.done")}
          </Button>
          <Button icon={Share2} onPress={() => Share.share({ message: link }).catch(() => {})}>
            {t("do.shareLink")}
          </Button>
        </>
      }
    >
      <View style={[styles.sent, { backgroundColor: tone.soft }]}>
        <CircleCheck size={44} color={tone.base} strokeWidth={2} />
      </View>
      <Intro title={t("do.sentTo", { name })} hint={t("do.sentToHint")} />
      <View style={styles.link}>
        <Text look="small" color={colors.muted} selectable numberOfLines={3}>
          {link}
        </Text>
      </View>
    </Screen>
  )
}

const Form = ({ report, action }: { report: Report; action: FormAction }) => {
  const { t } = useText()
  const { role } = useMe()
  const { take, isBusy } = useStep(report)
  const [today] = useState(() => dayAfter(new Date(), 0))
  const page = useRef<ScrollPage>(null)
  const [note, setNote] = useState("")
  const [photos, setPhotos] = useState<Photo[]>([])
  const [rating, setRating] = useState(0)
  const [workerId, setWorkerId] = useState("")
  const [taker, setTaker] = useState<Taker>({})
  const [severity, setSeverity] = useState(report.severity)
  const [categoryId, setCategoryId] = useState(report.category?.id ?? "")
  const [reason, setReason] = useState<HoldReason>("PARTS")
  const [until, setUntil] = useState<Date | null>(null)
  const [cost, setCost] = useState(emptyCost)
  const [at, setAt] = useState<Position | null>(null)
  const [hasTried, setHasTried] = useState(false)
  const picker = usePicker({ photos, onChange: setPhotos })
  const { locate, isFinding } = useLocate(setAt)
  const move = useSend<Report>({
    done: t("do.reassign.done"),
    onDone: ({ partnerLink }) => {
      if (!partnerLink) goBack()
    },
    refresh: ["/reports"],
  })
  const moved = move.data?.partnerLink ? move.data : null

  const hasPhotos = WITH_PHOTOS.includes(action)
  useEffect(() => {
    if (hasPhotos) lostFiles().then(({ photos: found }) => setPhotos((now) => [...now, ...found].slice(0, MOST_PHOTOS)))
  }, [hasPhotos])
  const look = useEffectEvent(() => locate({ quiet: true }))
  useEffect(() => {
    if (action === "resolve") look()
  }, [action])

  if (moved?.partnerLink) return <SentOut name={moved.team?.name ?? moved.partner?.name ?? ""} link={moved.partnerLink} />

  const text = note.trim()
  const needsNote = action === "hold" ? reason === "OTHER" : !FREE_NOTE.includes(action) && !WITHOUT_NOTE.includes(action)
  const noteProblem = needsNote && text.length < 3 ? t("do.needNote") : undefined
  const photoProblem = action === "resolve" && role === "WORKER" && !photos.length ? t("do.resolve.needPhoto") : undefined
  const isReady = action === "assign" ? Boolean(workerId) : action === "reassign" ? Boolean(taker.officerId || taker.teamId) : action === "confirm" ? rating > 0 : true

  const valuesOf = () => {
    if (action === "verify") return { severity, categoryId }
    if (action === "assign") return { workerId, note: text }
    if (action === "confirm") return { rating, comment: text }
    if (action === "hold") return { reason, note: text, until: until && dayAfter(until, 0, 18).toISOString() }
    if (action === "resolve") return { note: text, ...at }
    if (action === "cost") return costValues(cost)
    return { note: text }
  }

  const submit = async () => {
    setHasTried(true)
    if (noteProblem && !photoProblem) page.current?.scrollToEnd({ animated: true })
    if (noteProblem || photoProblem || (action === "cost" && !isCostReady(cost))) return
    if (action === "reassign") return move.send({ path: `/reports/${report.id}/reassign`, body: { ...taker, ...(text && { note: text }) } })
    if (await take(action, { values: valuesOf(), photos })) goBack()
  }

  const noteLabel: Key = action === "verify" || action === "cost" ? "do.progress.note" : action === "hold" && needsNote ? "do.hold.what" : `do.${action}.note`

  return (
    <Screen
      ref={page}
      header={<Header close onBack={goBack} />}
      footer={
        <Button busy={isBusy || picker.isBusy || move.isPending} disabled={!isReady} look={action === "reject" ? "danger" : "primary"} onPress={submit}>
          {t(action === "hand-back" ? "do.hand-back.send" : stepName(action, report))}
        </Button>
      }
    >
      <Intro title={t(`do.${action}.title`)} about={report.title} hint={HINTS[action] && t(HINTS[action])} />

      {action === "confirm" && (
        <View style={styles.rating}>
          <Stars value={rating} onChange={setRating} size={48} />
        </View>
      )}

      {action === "verify" && (
        <>
          <View style={styles.group}>
            <Text look="heading">{t("do.severity")}</Text>
            <Chips wrap value={severity} onChange={(key) => setSeverity(key as Severity)} options={SEVERITIES.map((key) => ({ key, name: t(`severity.${key}`) }))} />
            <Text look="small" color={colors.muted}>
              {t("do.severityHint")}
            </Text>
          </View>
          <View style={styles.group}>
            <Text look="heading">{t("do.category")}</Text>
            <Kinds value={categoryId} onChange={setCategoryId} />
          </View>
        </>
      )}

      {action === "assign" && <Workers value={workerId} onChange={setWorkerId} />}
      {action === "reassign" && <Takers report={report} value={taker} onChange={setTaker} />}
      {action === "cost" && <CostForm value={cost} onChange={setCost} hasTried={hasTried} />}

      {action === "hold" && (
        <>
          <View style={styles.group}>
            <Text look="label">{t("do.hold.why")}</Text>
            <Chips wrap value={reason} onChange={(key) => setReason(key as HoldReason)} options={REASONS.map((key) => ({ key, name: t(`hold.${key}`) }))} />
          </View>
          <Days label={t("do.hold.until")} hint={t("do.hold.untilHint")} first={dayAfter(today, 1)} value={until} onChange={setUntil} />
        </>
      )}

      {hasPhotos && (
        <View style={styles.group}>
          <Text look="label">{t(action === "resolve" ? "do.resolve.photos" : "do.photos")}</Text>
          <PhotoPicker picker={picker} photos={photos} error={hasTried ? photoProblem : undefined} />
          {action === "resolve" && <Here report={report} at={at} isFinding={isFinding} locate={() => locate()} />}
        </View>
      )}

      {!WITHOUT_NOTE.includes(action) && <Field label={t(noteLabel)} value={note} onChangeText={setNote} multiline maxLength={1000} error={hasTried ? noteProblem : undefined} />}
    </Screen>
  )
}

export default function ActionPage() {
  const { id, action } = useLocalSearchParams<{ id: string; action: FormAction }>()
  const { data, error, refetch, isPlaceholderData } = useReport(id)
  if (data && !isPlaceholderData) return <Form key={action} report={data} action={action} />
  return <Screen>{error ? <Failed error={error} retry={refetch} /> : <Loading count={2} />}</Screen>
}

const styles = StyleSheet.create({
  intro: { gap: 6 },
  group: { gap: 10 },
  rating: { paddingVertical: 10 },
  sent: { width: 92, height: 92, borderRadius: 46, alignItems: "center", justifyContent: "center" },
  link: { padding: 18, borderRadius: 26, backgroundColor: colors.fill },
})
