import { useLocalSearchParams } from "expo-router"
import { UserRoundX } from "@/components/icons"
import { useEffect, useState } from "react"
import { StyleSheet, View } from "react-native"
import { Avatar, Empty, Failed, Loading, Stars } from "@/components/bits"
import { Button } from "@/components/button"
import { Chips } from "@/components/chips"
import { Choice } from "@/components/choice"
import { Field } from "@/components/field"
import { Kinds } from "@/components/kinds"
import { PhotoPicker } from "@/components/photos"
import { type FormAction, stepName, useStep } from "@/components/report/steps"
import { Header, Screen, goBack } from "@/components/screen"
import { Text } from "@/components/text"
import { useGet } from "@/lib/hooks"
import { type Key, useText } from "@/lib/i18n"
import { MOST_PHOTOS, lostFiles } from "@/lib/photos"
import { useReport } from "@/lib/reports"
import { useMe } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Photo, Report, Severity, Worker } from "@/lib/types"
import { usePicker } from "@/lib/use-picker"

const SEVERITIES: Severity[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]
const HINTS: Partial<Record<FormAction, Key>> = {
  verify: "do.verify.hint",
  resolve: "do.resolve.hint",
  progress: "do.progress.hint",
  reopen: "do.reopen.hint",
  reject: "do.reject.hint",
}
const WITH_PHOTOS: FormAction[] = ["resolve", "progress", "provide-info"]
const WITHOUT_NOTE_RULE: FormAction[] = ["verify", "assign", "confirm"]

const Workers = ({ value, onChange }: { value: string; onChange: (id: string) => void }) => {
  const { t, tn } = useText()
  const { data, error, refetch } = useGet<Worker[]>("/users/workers")
  if (error && !data) return <Failed error={error} retry={refetch} />
  if (!data) return <Loading />
  if (!data.length) {
    return (
      <Empty icon={UserRoundX} title={t("do.noWorkers")}>
        {t("do.noWorkersHint")}
      </Empty>
    )
  }
  return (
    <View style={styles.list} accessibilityRole="radiogroup">
      {data.map((worker) => (
        <Choice
          key={worker.id}
          mark={<Avatar person={worker} size={48} online={worker.isOnline} />}
          title={worker.username}
          note={[worker.region, worker.openTasks ? tn("tasks.open", worker.openTasks) : t("do.free")].filter(Boolean).join(", ")}
          isOn={value === worker.id}
          onPress={() => onChange(worker.id)}
        />
      ))}
    </View>
  )
}

const Form = ({ report, action }: { report: Report; action: FormAction }) => {
  const { t } = useText()
  const { role } = useMe()
  const { take, isBusy } = useStep(report)
  const [note, setNote] = useState("")
  const [photos, setPhotos] = useState<Photo[]>([])
  const [rating, setRating] = useState(0)
  const [workerId, setWorkerId] = useState("")
  const [severity, setSeverity] = useState(report.severity)
  const [categoryId, setCategoryId] = useState(report.category?.id ?? "")
  const [hasTried, setHasTried] = useState(false)
  const picker = usePicker({ photos, onChange: setPhotos })

  const hasPhotos = WITH_PHOTOS.includes(action)
  useEffect(() => {
    if (hasPhotos) lostFiles().then(({ photos: found }) => setPhotos((now) => [...now, ...found].slice(0, MOST_PHOTOS)))
  }, [hasPhotos])

  const noteProblem = !WITHOUT_NOTE_RULE.includes(action) && note.trim().length < 3 ? t("do.needNote") : undefined
  const photoProblem = action === "resolve" && role === "WORKER" && !photos.length ? t("do.resolve.needPhoto") : undefined
  const isReady = action === "assign" ? Boolean(workerId) : action === "confirm" ? rating > 0 : true

  const submit = async () => {
    setHasTried(true)
    if (noteProblem || photoProblem) return
    const text = note.trim()
    const values =
      action === "verify" ? { severity, categoryId } : action === "assign" ? { workerId, note: text } : action === "confirm" ? { rating, comment: text } : { note: text }
    if (await take(action, { values, photos })) goBack()
  }

  const noteLabel: Key = action === "assign" ? "do.assign.note" : `do.${action === "verify" ? "progress" : action}.note`

  return (
    <Screen
      header={<Header close onBack={goBack} />}
      footer={
        <Button busy={isBusy || picker.isBusy} disabled={!isReady} look={action === "reject" ? "danger" : "primary"} onPress={submit}>
          {t(stepName(action, report))}
        </Button>
      }
    >
      <View style={styles.intro}>
        <Text look="title" accessibilityRole="header">
          {t(`do.${action}.title`)}
        </Text>
        <Text color={colors.muted}>{report.title}</Text>
        {HINTS[action] && <Text color={colors.muted}>{t(HINTS[action])}</Text>}
      </View>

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

      {hasPhotos && (
        <View style={styles.group}>
          <Text look="label">{t(action === "resolve" ? "do.resolve.photos" : "do.photos")}</Text>
          <PhotoPicker picker={picker} photos={photos} error={hasTried ? photoProblem : undefined} />
        </View>
      )}

      {action !== "verify" && <Field label={t(noteLabel)} value={note} onChangeText={setNote} multiline maxLength={1000} error={hasTried ? noteProblem : undefined} />}
    </Screen>
  )
}

export default function ActionPage() {
  const { id, action } = useLocalSearchParams<{ id: string; action: FormAction }>()
  const { data, error, refetch, isPlaceholderData } = useReport(id)
  if (data && !isPlaceholderData) return <Form report={data} action={action} />
  return <Screen>{error ? <Failed error={error} retry={refetch} /> : <Loading count={2} />}</Screen>
}

const styles = StyleSheet.create({
  intro: { gap: 6 },
  group: { gap: 10 },
  list: { gap: 2 },
  rating: { paddingVertical: 10 },
})
