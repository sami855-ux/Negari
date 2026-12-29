import { router } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { StyleSheet, View, useWindowDimensions } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Button } from "@/components/button"
import { DrawnMark } from "@/components/drawn-mark"
import { LanguageSwitch } from "@/components/language-switch"
import { Text } from "@/components/text"
import { useText } from "@/lib/i18n"
import { colors, tones } from "@/lib/theme"

export default function Welcome() {
  const { t } = useText()
  const { width, height } = useWindowDimensions()
  const { top, bottom } = useSafeAreaInsets()
  return (
    <View style={styles.page}>
      <StatusBar style="light" />
      <View style={[styles.inside, { paddingTop: top + 14, paddingBottom: Math.max(bottom, 16) + 8 }]}>
        <View style={styles.bar}>
          <Text look="heading" color={colors.white}>
            Negari
          </Text>
          <LanguageSwitch />
        </View>
        <View style={styles.mark} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <DrawnMark size={Math.min(width * 0.78, height * 0.36, 380)} colors={["#ffffff", "#9ed3b9", "#ffffff"]} />
        </View>
        <Text look="display" color={colors.white} accessibilityRole="header" style={styles.title}>
          {t("welcome.title")}
        </Text>
        <View style={styles.buttons}>
          <Button look="light" onPress={() => router.push("/signup")}>
            {t("welcome.start")}
          </Button>
          <Button onPress={() => router.push("/login")} style={styles.second}>
            {t("welcome.signIn")}
          </Button>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: tones.CITIZEN.base },
  inside: { flex: 1, width: "100%", maxWidth: 560, alignSelf: "center", paddingHorizontal: 24 },
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  mark: { flex: 1, justifyContent: "center", marginLeft: -10 },
  title: { marginBottom: 28 },
  buttons: { gap: 10 },
  second: { backgroundColor: tones.CITIZEN.deep },
})
