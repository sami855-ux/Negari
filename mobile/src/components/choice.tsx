import { Check } from "@/components/icons"
import type { ReactNode } from "react"
import { StyleSheet, View } from "react-native"
import { useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import { Press } from "./press"
import { Text } from "./text"

type Props = { title: string; note?: string; mark?: ReactNode; isOn: boolean; onPress: () => void }

export const Choice = ({ title, note, mark, isOn, onPress }: Props) => {
  const tone = useTone()
  return (
    <Press depth={0.985} onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: isOn }} style={[styles.choice, isOn && { backgroundColor: tone.soft }]}>
      {mark}
      <View style={styles.text}>
        <Text look="strong" numberOfLines={1}>
          {title}
        </Text>
        {note && (
          <Text look="small" color={colors.muted} numberOfLines={1}>
            {note}
          </Text>
        )}
      </View>
      <View style={[styles.check, isOn && { borderColor: tone.base, backgroundColor: tone.base }]}>{isOn && <Check size={14} color={colors.white} strokeWidth={3.2} />}</View>
    </Press>
  )
}

const styles = StyleSheet.create({
  choice: { minHeight: 68, flexDirection: "row", alignItems: "center", gap: 13, marginHorizontal: -10, paddingHorizontal: 10, paddingVertical: 10, borderRadius: 22 },
  text: { flex: 1 },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: "#cbd2d5", alignItems: "center", justifyContent: "center" },
})
