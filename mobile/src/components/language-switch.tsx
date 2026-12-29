import { Pressable, StyleSheet, View } from "react-native"
import { LANGUAGES, type Locale, setLocale, useText } from "@/lib/i18n"
import { colors, fonts } from "@/lib/theme"
import { Text } from "./text"

export const LanguageSwitch = ({ onChange }: { onChange?: (locale: Locale) => void }) => {
  const { locale } = useText()
  return (
    <View style={styles.box} accessibilityRole="radiogroup">
      {(Object.entries(LANGUAGES) as [Locale, string][]).map(([key, name]) => {
        const isOn = key === locale
        return (
          <Pressable
            key={key}
            onPress={() => {
              setLocale(key)
              onChange?.(key)
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: isOn }}
            hitSlop={6}
            style={[styles.option, isOn && styles.on]}
          >
            <Text look="label" color={isOn ? colors.ink : colors.muted} style={{ fontFamily: isOn ? fonts.semibold : fonts.medium }}>
              {name}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { flexDirection: "row", padding: 3, borderRadius: 11, backgroundColor: "#e7ebed" },
  option: { minHeight: 34, justifyContent: "center", paddingHorizontal: 13, borderRadius: 9 },
  on: { backgroundColor: colors.white, boxShadow: "0 1px 3px rgba(20, 24, 27, 0.12)" },
})
