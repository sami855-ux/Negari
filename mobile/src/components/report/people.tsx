import { router } from "expo-router"
import { MessageCircle } from "lucide-react-native"
import { StyleSheet, View } from "react-native"
import { useText } from "@/lib/i18n"
import { useMe } from "@/lib/session"
import { colors, tones } from "@/lib/theme"
import type { Person, Report } from "@/lib/types"
import { Avatar, Card } from "../bits"
import { IconButton } from "../button"
import { Text } from "../text"

const Line = ({ person, label }: { person: Person | null; label: string }) => {
  const { t } = useText()
  const me = useMe()
  return (
    <View style={styles.line}>
      <Avatar person={person} />
      <View style={styles.text}>
        <Text look="strong" numberOfLines={1}>
          {person ? (person.id === me.id ? t("you") : person.username) : t("detail.anonymous")}
        </Text>
        <Text look="small" color={colors.muted}>
          {label}
        </Text>
      </View>
      {person && person.id !== me.id && (
        <IconButton
          icon={MessageCircle}
          label={t("detail.message", { name: person.username })}
          color={tones[me.role].base}
          onPress={() => router.push({ pathname: "/chat/[id]", params: { id: person.id } })}
        />
      )}
    </View>
  )
}

export const People = ({ report }: { report: Report }) => {
  const { t } = useText()
  return (
    <Card style={styles.card}>
      <Line person={report.reporter ?? null} label={report.isAnonymous && report.isMine ? t("detail.hidden") : t("role.CITIZEN")} />
      {report.officer && <Line person={report.officer} label={t("role.OFFICER")} />}
      {report.worker && <Line person={report.worker} label={t("role.WORKER")} />}
    </Card>
  )
}

const styles = StyleSheet.create({
  card: { gap: 14, paddingVertical: 15 },
  line: { flexDirection: "row", alignItems: "center", gap: 12 },
  text: { flex: 1, gap: 1 },
})
