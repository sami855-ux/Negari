import { Linking, StyleSheet, View } from "react-native"
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated"
import { useConfig } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { colors } from "@/lib/theme"
import { Phone } from "./icons"
import { Press } from "./press"
import { Text } from "./text"

/** The numbers an administrator entered. Negari never stands in for an emergency call. */
export const Emergency = () => {
  const { t } = useText()
  const numbers = useConfig()?.emergencyNumbers
  if (!numbers?.length) return null
  return (
    <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(140)} layout={LinearTransition.duration(180)} style={styles.box}>
      <Text look="strong" color={colors.danger}>
        {t("alert.call")}
      </Text>
      <View style={styles.numbers}>
        {numbers.map(({ label, number }) => (
          <Press
            key={number}
            onPress={() => Linking.openURL(`tel:${number.replace(/\s/g, "")}`).catch(() => {})}
            accessibilityLabel={t("alert.callNumber", { name: label, number })}
            style={styles.number}
          >
            <Phone size={16} color={colors.danger} strokeWidth={2.3} />
            <Text look="label">{label}</Text>
            <Text look="strong">{number}</Text>
          </Press>
        ))}
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  box: { gap: 14, marginTop: 4, marginBottom: 10, padding: 18, borderRadius: 28, backgroundColor: colors.dangerSoft },
  numbers: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  number: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, borderRadius: 22, backgroundColor: colors.white },
})
