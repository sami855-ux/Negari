import { Image } from "expo-image"
import { StyleSheet, View } from "react-native"
import { useText } from "@/lib/i18n"
import { colors } from "@/lib/theme"
import type { Report } from "@/lib/types"
import { Section, Stars } from "../bits"
import type { Viewing } from "../photos"
import { Press } from "../press"
import { Text } from "../text"
import { ProofLine } from "./proof"

export const Result = ({ report, onOpen }: { report: Report; onOpen: (viewing: Viewing) => void }) => {
  const { t } = useText()
  const { resolutionImages: images, resolutionNote, feedback } = report
  if (!images.length && !resolutionNote && !feedback) return null
  return (
    <Section title={t("detail.result")} style={styles.group}>
      {images.length > 0 && (
        <View style={styles.photos}>
          {images.map((image, index) => (
            <Press key={image} onPress={() => onOpen({ images, index })} accessibilityLabel={t("photo.view")} style={images.length === 1 ? styles.wide : styles.half}>
              <Image source={image} style={[styles.photo, images.length === 1 && styles.tall]} contentFit="cover" transition={120} />
            </Press>
          ))}
        </View>
      )}
      <ProofLine report={report} />
      {resolutionNote && <Text>{resolutionNote}</Text>}
      {feedback && (
        <View style={styles.feedback}>
          <Stars value={feedback.rating} size={22} />
          {feedback.comment && <Text>{feedback.comment}</Text>}
          {feedback.reply && (
            <View>
              <Text look="small" color={colors.muted}>
                {t("detail.reply")}
              </Text>
              <Text>{feedback.reply}</Text>
            </View>
          )}
        </View>
      )}
    </Section>
  )
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  photos: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  wide: { width: "100%" },
  half: { flexBasis: "47%", flexGrow: 1 },
  photo: { width: "100%", height: 150, borderRadius: 26, backgroundColor: colors.fill },
  tall: { height: 216 },
  feedback: { gap: 10, padding: 18, borderRadius: 26, backgroundColor: colors.fill },
})
