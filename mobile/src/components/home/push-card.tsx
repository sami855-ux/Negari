import AsyncStorage from "@react-native-async-storage/async-storage"
import { BellRing } from "lucide-react-native"
import { useEffect, useState } from "react"
import { StyleSheet, View } from "react-native"
import Animated, { FadeOut, LinearTransition } from "react-native-reanimated"
import { useText } from "@/lib/i18n"
import { askForPush, pushStatus } from "@/lib/push"
import { useMe, useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import { Button } from "../button"
import { Text } from "../text"
import { toast } from "../toast"

const LATER = "negari.push.later"

/** Asks once, with the reason, before the phone's own question appears. */
export const PushCard = () => {
  const { t } = useText()
  const { role } = useMe()
  const tone = useTone()
  const [isOpen, setIsOpen] = useState(false)
  useEffect(() => {
    Promise.all([pushStatus(), AsyncStorage.getItem(LATER)]).then(([status, later]) => setIsOpen(status === "undetermined" && !later))
  }, [])
  if (!isOpen) return null
  const close = () => {
    setIsOpen(false)
    AsyncStorage.setItem(LATER, "yes")
  }
  return (
    <Animated.View exiting={FadeOut.duration(150)} layout={LinearTransition} style={styles.card}>
      <View style={styles.row}>
        <BellRing size={22} color={tone.base} />
        <View style={styles.text}>
          <Text look="strong">{t("push.title")}</Text>
          <Text look="small" color={colors.muted}>
            {t(role === "CITIZEN" ? "push.CITIZEN" : "push.staff")}
          </Text>
        </View>
      </View>
      <View style={styles.buttons}>
        <Button small look="quiet" onPress={close}>
          {t("push.later")}
        </Button>
        <Button
          small
          onPress={async () => {
            close()
            if (await askForPush()) toast.success(t("push.on"))
          }}
        >
          {t("push.allow")}
        </Button>
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  card: { gap: 12, padding: 16, borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: colors.white },
  row: { flexDirection: "row", gap: 13 },
  text: { flex: 1, gap: 3 },
  buttons: { flexDirection: "row", justifyContent: "flex-end", gap: 6 },
})
