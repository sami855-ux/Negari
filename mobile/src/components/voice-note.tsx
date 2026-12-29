import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from "expo-audio"
import { Mic, Square } from "@/components/icons"
import { useEffect, useEffectEvent, useState } from "react"
import { StyleSheet, View } from "react-native"
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated"
import { api } from "@/lib/api"
import { appendFile } from "@/lib/files"
import { useConfig } from "@/lib/hooks"
import { explain, useText } from "@/lib/i18n"
import { colors } from "@/lib/theme"
import { Button } from "./button"
import { Text } from "./text"
import { toast } from "./toast"

const LONGEST = 120

const Pulse = () => {
  const glow = useSharedValue(1)
  useEffect(() => {
    glow.set(withRepeat(withTiming(0.25, { duration: 650 }), -1, true))
  }, [glow])
  const style = useAnimatedStyle(() => ({ opacity: glow.get() }))
  return <Animated.View style={[styles.pulse, style]} />
}

type Props = { onText: (text: string) => void; startNow?: boolean }

const Recorder = ({ onText, startNow }: Props) => {
  const { t } = useText()
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY)
  const { isRecording, durationMillis } = useAudioRecorderState(recorder, 500)
  const [isWriting, setIsWriting] = useState(false)
  const seconds = Math.floor(durationMillis / 1000)

  const record = async () => {
    const { granted } = await AudioModule.requestRecordingPermissionsAsync()
    if (!granted) return toast.error(t("voice.denied"))
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })
    await recorder.prepareToRecordAsync()
    recorder.record({ forDuration: LONGEST })
  }

  const start = () => record().catch((error) => toast.error(explain(error)))
  const startSoon = useEffectEvent(start)
  useEffect(() => {
    if (startNow) startSoon()
  }, [startNow])

  const finish = async () => {
    setIsWriting(true)
    try {
      await recorder.stop()
      await setAudioModeAsync({ allowsRecording: false })
      if (!recorder.uri) return
      const form = new FormData()
      await appendFile(form, "audio", { uri: recorder.uri, name: "note.m4a", type: "audio/mp4" })
      const { text } = await api<{ text: string }>("/reports/transcribe", { method: "POST", body: form })
      if (text) onText(text)
      else toast.info(t("voice.empty"))
    } catch (error) {
      toast.error(explain(error))
    } finally {
      setIsWriting(false)
    }
  }

  if (isWriting) {
    return (
      <Button small look="light" busy>
        {t("voice.working")}
      </Button>
    )
  }
  if (!isRecording) {
    return (
      <Button small look="light" icon={Mic} onPress={start}>
        {t("voice.record")}
      </Button>
    )
  }
  return (
    <View style={styles.row}>
      <Pulse />
      <Text look="label">
        {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
      </Text>
      <Button small look="light" icon={Square} onPress={finish}>
        {t("voice.stop")}
      </Button>
    </View>
  )
}

/** Only there when the server can turn speech into text. */
export const VoiceNote = (props: Props) => (useConfig()?.voiceNotes ? <Recorder {...props} /> : null)

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  pulse: { width: 11, height: 11, borderRadius: 6, marginLeft: 6, backgroundColor: colors.danger },
})
