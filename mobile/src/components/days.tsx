import { useState } from "react"
import { FlatList, StyleSheet, View } from "react-native"
import { dayOf, dayParts, weekday } from "@/lib/format"
import { useText } from "@/lib/i18n"
import { useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import { Press } from "./press"
import { Text } from "./text"

const WIDTH = 58
const GAP = 8
const AHEAD = 120

/** Counts days on the calendar, so the clock change of another country can't skip one. */
export const dayAfter = (day: Date, count: number, hour = 0) => new Date(day.getFullYear(), day.getMonth(), day.getDate() + count, hour)

type Props = { label: string; hint?: string; error?: string; first: Date; value: Date | null; onChange: (day: Date | null) => void; needed?: boolean }

/** The next days in a row, because a day close by is one tap away. */
export const Days = ({ label, hint, error, first, value, onChange, needed }: Props) => {
  const { t } = useText()
  const tone = useTone()
  const [today] = useState(() => new Date().toDateString())
  const chosen = value?.toDateString()
  const days = Array.from({ length: AHEAD }, (_, index) => dayAfter(first, index))
  return (
    <View style={styles.box}>
      <View style={styles.head}>
        <Text look="label" style={styles.grow}>
          {label}
        </Text>
        {value && (
          <Text look="label" color={tone.base}>
            {dayOf(value)}
          </Text>
        )}
      </View>
      <FlatList
        horizontal
        data={days}
        keyExtractor={(day) => day.toDateString()}
        extraData={chosen}
        initialNumToRender={8}
        getItemLayout={(_, index) => ({ length: WIDTH + GAP, offset: (WIDTH + GAP) * index, index })}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={styles.strip}
        contentContainerStyle={styles.row}
        renderItem={({ item: day }) => {
          const isOn = day.toDateString() === chosen
          const { day: number, month } = dayParts(day)
          return (
            <Press
              onPress={() => onChange(isOn && !needed ? null : day)}
              accessibilityRole="radio"
              accessibilityState={{ checked: isOn }}
              accessibilityLabel={dayOf(day)}
              style={[styles.day, isOn && { backgroundColor: tone.base }]}
            >
              <Text look="tiny" color={isOn ? "rgba(255, 255, 255, 0.85)" : colors.muted} maxFontSizeMultiplier={1.1} numberOfLines={1}>
                {day.toDateString() === today ? t("today") : weekday(day)}
              </Text>
              <Text look="heading" color={isOn ? colors.white : colors.ink} maxFontSizeMultiplier={1.1}>
                {number}
              </Text>
              <Text look="tiny" color={isOn ? "rgba(255, 255, 255, 0.85)" : colors.muted} maxFontSizeMultiplier={1.1} numberOfLines={1}>
                {month}
              </Text>
            </Press>
          )
        }}
      />
      {(error ?? hint) && (
        <Text look="small" color={error ? colors.danger : colors.muted}>
          {error ?? hint}
        </Text>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  box: { gap: 9 },
  head: { flexDirection: "row", gap: 12 },
  strip: { marginHorizontal: -20, flexGrow: 0 },
  row: { gap: GAP, paddingHorizontal: 20 },
  day: { width: WIDTH, alignItems: "center", gap: 1, paddingVertical: 11, borderRadius: 22, backgroundColor: colors.fill },
})
