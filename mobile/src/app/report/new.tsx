import { LocateFixed, X } from "lucide-react-native"
import { useEffect, useEffectEvent, useState } from "react"
import { StyleSheet, View } from "react-native"
import Animated, { FadeIn, useAnimatedStyle, withTiming } from "react-native-reanimated"
import { Loading } from "@/components/bits"
import { Button, IconButton } from "@/components/button"
import { CategoryGrid } from "@/components/category-grid"
import { Field, Switch } from "@/components/field"
import { type Focus, Map } from "@/components/map"
import { PhotoPicker } from "@/components/photos"
import { Nearby } from "@/components/report/nearby"
import { Sent } from "@/components/report/sent"
import { Footer, Header, Screen, goBack } from "@/components/screen"
import { Sheet } from "@/components/sheet"
import { Text } from "@/components/text"
import { toast } from "@/components/toast"
import { VoiceNote } from "@/components/voice-note"
import { type Draft, useDraft } from "@/lib/draft"
import { useConfig, useDebounced, useRefresh } from "@/lib/hooks"
import { type Key, explain, useText } from "@/lib/i18n"
import { describe } from "@/lib/location"
import { post } from "@/lib/outbox"
import { MOST_PHOTOS, lostFiles } from "@/lib/photos"
import { useMe, useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Report } from "@/lib/types"
import { useBack } from "@/lib/use-back"
import { useLocate } from "@/lib/use-locate"

const STEPS: Key[] = ["report.stepWhat", "report.stepWhere", "report.stepLast"]
type StepProps = { draft: Draft; set: (values: Partial<Draft>) => void }
type WhatProps = StepProps & {
  setPhotos: ReturnType<typeof useDraft>["setPhotos"]
  onWork: (isWorking: boolean) => void
  problems: { title?: string; description?: string }
}

const Part = ({ isOn }: { isOn: boolean }) => {
  const tone = useTone()
  const fill = useAnimatedStyle(() => ({ width: withTiming(isOn ? "100%" : "0%", { duration: 280 }) }))
  return (
    <View style={styles.part}>
      <Animated.View style={[styles.fill, { backgroundColor: tone.base }, fill]} />
    </View>
  )
}

const Top = ({ step, onBack, onClose }: { step: number; onBack: () => void; onClose: () => void }) => {
  const { t } = useText()
  return (
    <View>
      <Header title={t(STEPS[step])} back={step > 0} onBack={onBack} right={<IconButton icon={X} label={t("close")} onPress={onClose} />} />
      <View style={styles.parts} accessible accessibilityLabel={`${step + 1} / ${STEPS.length}`}>
        {STEPS.map((key, index) => (
          <Part key={key} isOn={index <= step} />
        ))}
      </View>
    </View>
  )
}

const What = ({ draft, set, setPhotos, onWork, problems }: WhatProps) => {
  const { t } = useText()
  return (
    <>
      <PhotoPicker
        label={t("report.photos")}
        hint={t("report.photosHint")}
        photos={draft.photos}
        onChange={setPhotos}
        onWork={onWork}
        video={draft.video}
        onVideo={(video) => set({ video })}
      />
      <Field label={t("report.title")} placeholder={t("report.titleHint")} value={draft.title} onChangeText={(title) => set({ title })} maxLength={120} error={problems.title} />
      <View style={styles.group}>
        <Field
          label={t("report.description")}
          placeholder={t("report.descriptionHint")}
          value={draft.description}
          onChangeText={(description) => set({ description })}
          multiline
          maxLength={3000}
          error={problems.description}
        />
        <VoiceNote onText={(text) => set({ description: [draft.description.trim(), text].filter(Boolean).join(" ") })} />
      </View>
    </>
  )
}

type WhereProps = StepProps & { focus: Focus | null; isFinding: boolean; locate: () => void }

const Where = ({ draft, set, focus, isFinding, locate }: WhereProps) => {
  const { t } = useText()
  const { spot } = draft
  const [start] = useState(spot && { ...spot, zoom: 17 })
  const settled = useDebounced(spot, 600)

  const name = useEffectEvent((found: Awaited<ReturnType<typeof describe>>) => {
    if (found) set({ city: found.city, area: found.area, ...(!draft.address && { address: found.address }) })
  })
  useEffect(() => {
    if (settled) describe(settled).then(name)
  }, [settled])

  return (
    <Animated.View entering={FadeIn.duration(220)} style={styles.map}>
      <Map place={spot} onPlace={(place) => set({ spot: place })} focus={focus ?? start} />
      <View style={styles.mapHint} pointerEvents="none">
        <Text look="small" center>
          {t("report.mapHint")}
        </Text>
      </View>
      <Button small look="light" icon={LocateFixed} busy={isFinding} onPress={locate} style={styles.locate}>
        {t("report.locate")}
      </Button>
    </Animated.View>
  )
}

const Last = ({ draft, set }: StepProps) => {
  const { t } = useText()
  const config = useConfig()
  return (
    <>
      {draft.spot && <Nearby spot={draft.spot} />}
      <View style={styles.group}>
        <Text look="strong">{t("report.kind")}</Text>
        <Text look="small" color={colors.muted}>
          {t("report.kindHint")}
        </Text>
        <CategoryGrid value={draft.categoryId} onChange={(categoryId) => set({ categoryId })} />
      </View>
      <View style={styles.switches}>
        <Switch label={t("report.urgent")} hint={t("report.urgentHint")} value={draft.isUrgent} onChange={(isUrgent) => set({ isUrgent })} />
        {config?.allowAnonymous !== false && (
          <>
            <View style={styles.line} />
            <Switch label={t("report.anonymous")} hint={t("report.anonymousHint")} value={draft.isAnonymous} onChange={(isAnonymous) => set({ isAnonymous })} />
          </>
        )}
      </View>
    </>
  )
}

export default function NewReport() {
  const { t } = useText()
  const me = useMe()
  const refresh = useRefresh()
  const { draft, set, setPhotos, clear, isEmpty } = useDraft(me.id)
  const [step, setStep] = useState(0)
  const [hasTried, setHasTried] = useState(false)
  const [isLeaving, setIsLeaving] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [isWorking, setIsWorking] = useState(false)
  const [sent, setSent] = useState<Report | null>()
  const [focus, setFocus] = useState<Focus | null>(null)
  const { locate, isFinding } = useLocate((spot) => {
    set({ spot })
    setFocus({ ...spot, zoom: 17, animate: true })
  })

  const isLoaded = Boolean(draft)
  useEffect(() => {
    if (!isLoaded) return
    lostFiles().then(({ photos, video }) => {
      setPhotos((now) => [...now, ...photos].slice(0, MOST_PHOTOS))
      if (video) set({ video })
    })
  }, [isLoaded, set, setPhotos])

  const close = () => (isEmpty || sent !== undefined ? goBack() : setIsLeaving(true))
  const back = () => (step > 0 && sent === undefined ? setStep(step - 1) : close())
  useBack(back)

  if (sent !== undefined) return <Sent report={sent} />
  if (!draft) return <Screen header={<Top step={0} onBack={back} onClose={close} />}>{<Loading count={2} />}</Screen>

  const problems = {
    title: hasTried && draft.title.trim().length < 4 ? t("report.needTitle") : undefined,
    description: hasTried && draft.description.trim().length < 10 ? t("report.needDescription") : undefined,
  }

  const submit = async () => {
    if (!draft.spot || isSending) return
    setIsSending(true)
    const { photos, video, spot, title, description, ...rest } = draft
    try {
      const report = await post<Report>({
        path: "/reports",
        step: "report",
        title: title.trim(),
        values: { title: title.trim(), description: description.trim(), ...rest, latitude: spot.latitude, longitude: spot.longitude },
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

  const next = () => {
    if (step === 0) {
      setHasTried(true)
      if (draft.title.trim().length < 4 || draft.description.trim().length < 10) return
      if (!draft.spot) locate()
    }
    if (step === 1 && !draft.spot) return toast.info(t("report.needPlace"))
    if (step === 2) return submit()
    setStep(step + 1)
  }

  const top = <Top step={step} onBack={back} onClose={close} />
  const button = (
    <Button onPress={next} busy={isSending || isWorking}>
      {t(step === 2 ? "report.send" : "next")}
    </Button>
  )
  return (
    <View style={styles.page}>
      {step === 1 ? (
        <>
          {top}
          <Where draft={draft} set={set} focus={focus} isFinding={isFinding} locate={locate} />
          <Footer>
            <Field label={t("report.address")} placeholder={t("report.addressHint")} value={draft.address} onChangeText={(address) => set({ address })} maxLength={200} />
            {button}
          </Footer>
        </>
      ) : (
        <Screen header={top} footer={button}>
          <Animated.View key={step} entering={FadeIn.duration(220)} style={styles.step}>
            {step === 0 ? <What draft={draft} set={set} setPhotos={setPhotos} onWork={setIsWorking} problems={problems} /> : <Last draft={draft} set={set} />}
          </Animated.View>
        </Screen>
      )}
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
  page: { flex: 1, backgroundColor: colors.paper },
  parts: { flexDirection: "row", gap: 5, paddingHorizontal: 20, paddingBottom: 12 },
  part: { flex: 1, height: 5, borderRadius: 3, overflow: "hidden", backgroundColor: "#dfe4e6" },
  fill: { height: 5, borderRadius: 3 },
  step: { gap: 22 },
  group: { gap: 10 },
  map: { flex: 1, backgroundColor: "#eceff0" },
  mapHint: { position: "absolute", top: 12, alignSelf: "center", maxWidth: "88%", paddingHorizontal: 13, paddingVertical: 7, borderRadius: 11, backgroundColor: "rgba(255, 255, 255, 0.94)", borderWidth: 1, borderColor: colors.line },
  locate: { position: "absolute", bottom: 26, alignSelf: "center", borderColor: colors.line, boxShadow: "0 2px 10px rgba(20, 24, 27, 0.14)" },
  switches: { paddingHorizontal: 16, borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: colors.white },
  line: { height: 1, backgroundColor: colors.line },
  leave: { gap: 10, marginTop: 4 },
})
