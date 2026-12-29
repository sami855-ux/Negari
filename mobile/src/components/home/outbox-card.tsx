import { router } from "expo-router"
import { ChevronRight, CloudUpload } from "lucide-react-native"
import { StyleSheet, View } from "react-native"
import { useText } from "@/lib/i18n"
import { useOutbox } from "@/lib/outbox"
import { colors } from "@/lib/theme"
import { Press } from "../press"
import { Text } from "../text"

export const OutboxCard = () => {
  const { t } = useText()
  const { items } = useOutbox()
  if (!items.length) return null
  const isStuck = items.some(({ problem }) => problem)
  return (
    <Press onPress={() => router.push("/outbox")} style={styles.card}>
      <CloudUpload size={22} color={isStuck ? colors.danger : colors.muted} />
      <View style={styles.text}>
        <Text look="strong">
          {t("offline.title")} ({items.length})
        </Text>
        <Text look="small" color={colors.muted} numberOfLines={1}>
          {items.map(({ title }) => title).join(", ")}
        </Text>
      </View>
      <ChevronRight size={20} color={colors.faint} />
    </Press>
  )
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 13, padding: 16, borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: colors.white },
  text: { flex: 1, gap: 2 },
})
