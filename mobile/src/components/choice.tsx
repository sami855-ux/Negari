import { Check } from "lucide-react-native"
import type { ReactNode } from "react"
import { StyleSheet, View } from "react-native"
import Animated, { ZoomIn } from "react-native-reanimated"
import { useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import { Press } from "./press"
import { Text } from "./text"

type Props = { title: string; note?: string; mark?: ReactNode; isOn: boolean; onPress: () => void }

export const Choice = ({ title, note, mark, isOn, onPress }: Props) => {
  const tone = useTone()
  return (
    <Press
      depth={0.985}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: isOn }}
      style={[styles.choice, isOn && { borderColor: tone.base, backgroundColor: tone.soft }]}
    >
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
      {isOn && (
        <Animated.View entering={ZoomIn.duration(160)} style={[styles.check, { backgroundColor: tone.base }]}>
          <Check size={14} color={colors.white} strokeWidth={3} />
        </Animated.View>
      )}
    </Press>
  )
}

const styles = StyleSheet.create({
  choice: { minHeight: 62, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 13, paddingVertical: 10, borderWidth: 1.5, borderColor: colors.line, borderRadius: 16, backgroundColor: colors.white },
  text: { flex: 1, gap: 1 },
  check: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
})
