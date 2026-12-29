import { ScrollView, StyleSheet } from "react-native"
import { useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import { Press } from "./press"
import { Text } from "./text"

type Option = { key: string; name: string }
type Props = { options: Option[]; value: string; onChange: (key: string) => void; inset?: number }

export const Chips = ({ options, value, onChange, inset = 20 }: Props) => {
  const tone = useTone()
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ marginHorizontal: -inset, flexGrow: 0 }}
      contentContainerStyle={[styles.row, { paddingHorizontal: inset }]}
    >
      {options.map(({ key, name }) => {
        const isOn = key === value
        return (
          <Press
            key={key}
            onPress={() => onChange(key)}
            accessibilityState={{ selected: isOn }}
            style={[styles.chip, isOn && { backgroundColor: tone.soft, borderColor: tone.base }]}
          >
            <Text look="label" color={isOn ? tone.deep : colors.ink}>
              {name}
            </Text>
          </Press>
        )
      })}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  row: { gap: 8 },
  chip: { minHeight: 38, justifyContent: "center", paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
})
