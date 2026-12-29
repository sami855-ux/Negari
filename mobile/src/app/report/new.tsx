import { useLocalSearchParams } from "expo-router"
import { useEffect, useEffectEvent, useRef, useState } from "react"
import { StyleSheet, TextInput, View } from "react-native"
import { Loading } from "@/components/bits"
import { Button } from "@/components/button"
import { Emergency } from "@/components/emergency"
import { Switch } from "@/components/field"
import type { Start } from "@/components/home/start"
import { Kinds } from "@/components/kinds"
import { PhotoPicker } from "@/components/photos"
import { Nearby } from "@/components/report/nearby"
import { Place } from "@/components/report/place"
import { PlannedHere } from "@/components/report/planned-here"
import { Sent } from "@/components/report/sent"
import { Header, Screen, type ScrollPage, goBack } from "@/components/screen"
import { Sheet } from "@/components/sheet"
import { Text } from "@/components/text"
import { toast } from "@/components/toast"
import { VoiceNote } from "@/components/voice-note"
import { titleOf, useDraft } from "@/lib/draft"
import { useConfig, useRefresh } from "@/lib/hooks"
import { explain, useText } from "@/lib/i18n"
import { post } from "@/lib/outbox"
import { MOST_PHOTOS, lostFiles } from "@/lib/photos"
import { useMe, useTone } from "@/lib/session"
import { colors, fonts, noOutline } from "@/lib/theme"
import type { Report } from "@/lib/types"
import { useBack } from "@/lib/use-back"
import { useLocate } from "@/lib/use-locate"
import { usePicker } from "@/lib/use-picker"

const SHORTEST = 10

type WordsProps = { value: string; onChange: (text: string) => void; error?: string; start?: Start }

const Words = ({ value, onChange, error, start }: WordsProps) => {
  const { t, locale } = useText()
  const tone = useTone()
  const [isFocused, setIsFocused] = useState(false)
  return (
    <View style={styles.group}>
      <View style={[styles.words, isFocused && { borderColor: tone.base, backgroundColor: colors.white }, error && { borderColor: colors.danger, backgroundColor: colors.white }]}>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={t("report.textHint")}
          placeholderTextColor={colors.faint}
          accessibilityLabel={t("report.stepWhat")}
          selectionColor={tone.base}
          autoFocus={start === "write"}
          multiline
          maxLength={3000}
          textAlignVertical="top"
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          style={[styles.input, locale === "am" && { lineHeight: 28 }]}
        />
        <View style={styles.voice}>
          <VoiceNote startNow={start === "voice"} onText={(text) => onChange([value.trim(), text].filter(Boolean).join(" "))} />
        </View>
      </View>
      {error && (
        <Text look="small" color={colors.danger} accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
    </View>
  )
}

export default function NewReport() {
  const { t } = useText()
  const me = useMe()
  const config = useConfig()
  const refresh = useRefresh()
  const page = useRef<ScrollPage>(null)
  const { start } = useLocalSearchParams<{ start?: Start }>()
  const { draft, set, setPhotos, clear, isEmpty } = useDraft(me.id)
  const [hasTried, setHasTried] = useState(false)
  const [isLeaving, setIsLeaving] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [sent, setSent] = useState<Report | null>()
  const { locate, isFinding } = useLocate(({ latitude, longitude }) => set({ spot: { latitude, longitude } }))
  const picker = usePicker({ photos: draft?.photos ?? [], onChange: setPhotos, onVideo: (video) => set({ video }) })

  // The camera comes first and the place after it, so the phone never asks two questions at once.
  const begin = useEffectEvent(async () => {
    const { photos, video } = await lostFiles()
    if (photos.length) setPhotos((now) => [...now, ...photos].slice(0, MOST_PHOTOS))
    else if (video) set({ video })
    else if (start === "camera") await picker.take()
    else if (start === "photos") await picker.choose()
    if (!draft?.spot) locate({ quiet: true })
  })
  const isLoaded = Boolean(draft)
  useEffect(() => {
    if (isLoaded) begin()
  }, [isLoaded])

  const close = () => (isEmpty || sent !== undefined ? goBack() : setIsLeaving(true))
  useBack(close)

  if (sent !== undefined) return <Sent report={sent} isUrgent={draft?.isUrgent} />
  const header = <Header title={t("report.new")} close onBack={close} />
  if (!draft) return <Screen header={header}>{<Loading count={2} />}</Screen>

  const text = draft.text.trim()
  const isShort = text.length < SHORTEST

  const submit = async () => {
    if (isSending) return
    if (isShort) {
      setHasTried(true)
      return page.current?.scrollTo({ y: 0, animated: true })
    }
    if (!draft.spot) return toast.info(t("report.needPlace"))
    setIsSending(true)
    const { photos, video, spot, text: _, ...rest } = draft
    const title = titleOf(text)
    try {
      const report = await post<Report>({
        path: "/reports",
        step: "report",
        title,
        values: { title, description: text, ...rest, latitude: spot.latitude, longitude: spot.longitude },
        photos,
        video,
      })
      await clear()
      refresh("/reports")
      setSent(report)
    } catch (error) {
      toast.error(explain(error))
      setIsSending(false)
    }
  }

  return (
    <View style={styles.page}>
      <Screen
        ref={page}
        header={header}
        footer={
          <Button onPress={submit} busy={isSending || picker.isBusy}>
            {t("report.send")}
          </Button>
        }
      >
        <PhotoPicker picker={picker} photos={draft.photos} video={draft.video} onVideo={(video) => set({ video })} />
        <Words value={draft.text} onChange={(value) => set({ text: value })} start={start} error={hasTried && isShort ? t("report.needText") : undefined} />
        <Place draft={draft} set={set} isFinding={isFinding} locate={() => locate()} />
        {draft.spot && <Nearby spot={draft.spot} />}
        {draft.spot && <PlannedHere spot={draft.spot} />}
        <View style={styles.kinds}>
          <Text look="heading">{t("report.kind")}</Text>
          <Text color={colors.muted} style={styles.kindHint}>
            {t("report.kindHint")}
          </Text>
          <Kinds value={draft.categoryId} onChange={(categoryId) => set({ categoryId })} />
        </View>
        <View>
          <Switch label={t("report.urgent")} hint={t("report.urgentHint")} value={draft.isUrgent} onChange={(isUrgent) => set({ isUrgent })} />
          {draft.isUrgent && <Emergency />}
          {config?.allowAnonymous !== false && (
            <Switch label={t("report.anonymous")} hint={t("report.anonymousHint")} value={draft.isAnonymous} onChange={(isAnonymous) => set({ isAnonymous })} />
          )}
        </View>
      </Screen>
      <Sheet open={isLeaving} onClose={() => setIsLeaving(false)} title={t("report.discard")} hint={t("report.discardHint")}>
        <View style={styles.leave}>
          <Button
            onPress={() => {
              setIsLeaving(false)
              goBack()
            }}
          >
            {t("report.leave")}
          </Button>
          <Button
            look="plain"
            onPress={async () => {
              setIsLeaving(false)
              await clear()
              goBack()
            }}
          >
            {t("report.clear")}
          </Button>
        </View>
      </Sheet>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.white },
  group: { gap: 8 },
  words: { borderWidth: 2, borderColor: colors.fill, borderRadius: 30, backgroundColor: colors.fill },
  input: { minHeight: 112, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 12, fontSize: 18, lineHeight: 26, fontFamily: fonts.regular, letterSpacing: -0.2, color: colors.ink, ...noOutline },
  voice: { alignItems: "flex-start", paddingHorizontal: 10, paddingBottom: 10 },
  kinds: { gap: 4 },
  kindHint: { marginBottom: 10 },
  leave: { gap: 10 },
})
