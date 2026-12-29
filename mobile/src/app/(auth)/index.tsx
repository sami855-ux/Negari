import { router } from "expo-router"
import { StyleSheet, View, useWindowDimensions } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Rise } from "@/components/bits"
import { Button } from "@/components/button"
import { DrawnMark } from "@/components/drawn-mark"
import { LanguageSwitch } from "@/components/language-switch"
import { Text } from "@/components/text"
import { useText } from "@/lib/i18n"

export default function Welcome() {
  const { t } = useText()
  const { width, height } = useWindowDimensions()
  const { top, bottom } = useSafeAreaInsets()
  return (
    <View style={[styles.page, { paddingTop: top + 12, paddingBottom: bottom + 20 }]}>
      <View style={styles.bar}>
        <Text look="heading">Negari</Text>
        <LanguageSwitch />
      </View>
      <View style={styles.middle}>
        <DrawnMark size={Math.min(width - 90, height * 0.36, 330)} />
      </View>
      <Rise order={2} style={styles.text}>
        <Text look="display" accessibilityRole="header">
          {t("welcome.title")}
        </Text>
        <View style={styles.buttons}>
          <Button onPress={() => router.push("/signup")}>{t("welcome.start")}</Button>
          <Button look="plain" onPress={() => router.push("/login")}>
            {t("welcome.signIn")}
          </Button>
        </View>
      </Rise>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, width: "100%", maxWidth: 560, alignSelf: "center", paddingHorizontal: 22 },
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  middle: { flex: 1, alignItems: "center", justifyContent: "center" },
  text: { gap: 24 },
  buttons: { gap: 10 },
})
