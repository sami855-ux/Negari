import { router, useFocusEffect } from "expo-router"
import { Camera, Images, type LucideIcon, Mic, PencilLine } from "@/components/icons"
import { useCallback, useState } from "react"
import { StyleSheet, View } from "react-native"
import { peekDraft } from "@/lib/draft"
import { useConfig } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { useMe, useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import { Press } from "../press"
import { Text } from "../text"

export type Start = "camera" | "photos" | "voice" | "write"
const open = (start: Start) => router.push({ pathname: "/report/new", params: { start } })

const Way = ({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) => {
  const tone = useTone()
  return (
    <Press onPress={onPress} accessibilityLabel={label} style={styles.way}>
      <Icon size={22} color={tone.base} strokeWidth={2.1} />
      <Text look="label" numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
    </Press>
  )
}

/** One tap from the home page to a photo, a voice note or the first word. */
export const StartReport = () => {
  const { t } = useText()
  const { id } = useMe()
  const tone = useTone()
  const hasVoice = useConfig()?.voiceNotes
  const [draft, setDraft] = useState("")
  useFocusEffect(
    useCallback(() => {
      peekDraft(id).then(setDraft)
    }, [id])
  )
  return (
    <View style={[styles.box, { backgroundColor: tone.soft }]}>
      <Press depth={0.985} onPress={() => open("write")} style={styles.write} accessibilityLabel={draft ? t("home.draft") : t("home.describe")}>
        <View style={styles.grow}>
          {draft !== "" && (
            <Text look="label" color={tone.base}>
              {t("home.draft")}
            </Text>
          )}
          <Text look="heading" color={draft ? tone.deep : colors.muted} style={styles.prompt} numberOfLines={2}>
            {draft || t("home.describe")}
          </Text>
        </View>
        <PencilLine size={22} color={tone.base} strokeWidth={2.1} />
      </Press>
      <View style={styles.ways}>
        <Way icon={Camera} label={t("home.camera")} onPress={() => open("camera")} />
        <Way icon={Images} label={t("home.photos")} onPress={() => open("photos")} />
        {hasVoice && <Way icon={Mic} label={t("home.voice")} onPress={() => open("voice")} />}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: 14, padding: 12, paddingTop: 22, borderRadius: 32 },
  write: { flexDirection: "row", alignItems: "flex-start", gap: 14, minHeight: 62, paddingHorizontal: 12 },
  grow: { flex: 1, gap: 3 },
  prompt: { letterSpacing: -0.4 },
  ways: { flexDirection: "row", gap: 8 },
  way: { flex: 1, minHeight: 74, alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 6, borderRadius: 22, backgroundColor: colors.white },
})
