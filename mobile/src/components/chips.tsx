import type { LucideIcon } from "./icons"
import { ScrollView, StyleSheet, View } from "react-native"
import { useTone } from "@/lib/session"
import { colors, float } from "@/lib/theme"
import { Press } from "./press"
import { Text } from "./text"

type Option = { key: string; name: string; icon?: LucideIcon; count?: number }
type Props = { options: Option[]; value: string; onChange: (key: string) => void; inset?: number; wrap?: boolean; floating?: boolean }

export const Chips = ({ options, value, onChange, inset = 20, wrap, floating }: Props) => {
  const tone = useTone()
  const chips = options.map(({ key, name, icon: Icon, count }) => {
    const isOn = key === value
    const front = isOn ? colors.white : colors.ink
    return (
      <Press
        key={key}
        onPress={() => onChange(key)}
        accessibilityState={{ selected: isOn }}
        style={[styles.chip, floating && styles.floating, isOn && { backgroundColor: tone.base }]}
      >
        {Icon && <Icon size={17} color={front} strokeWidth={2.1} />}
        <Text look="label" color={front}>
          {name}
        </Text>
        {count !== undefined && (
          <Text look="label" color={isOn ? "rgba(255, 255, 255, 0.8)" : colors.muted}>
            {count}
          </Text>
        )}
      </Press>
    )
  })
  if (wrap) return <View style={[styles.row, styles.wrap]}>{chips}</View>
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ marginHorizontal: -inset, flexGrow: 0 }}
      contentContainerStyle={[styles.row, { paddingHorizontal: inset }, floating && styles.room]}
    >
      {chips}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  wrap: { flexWrap: "wrap" },
  room: { paddingVertical: 10 },
  chip: { minHeight: 42, flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 16, borderRadius: 21, backgroundColor: colors.fill },
  floating: { backgroundColor: colors.white, boxShadow: float },
})
