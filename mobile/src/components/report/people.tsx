import { router } from "expo-router"
import { MessageCircle } from "@/components/icons"
import { StyleSheet, View } from "react-native"
import { useText } from "@/lib/i18n"
import { useMe } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Person, Report } from "@/lib/types"
import { Avatar } from "../bits"
import { IconButton } from "../button"
import { Text } from "../text"

const Line = ({ person, label }: { person: Person | null; label: string }) => {
  const { t } = useText()
  const me = useMe()
  return (
    <View style={styles.line}>
      <Avatar person={person} size={48} />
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
          look="fill"
          icon={MessageCircle}
          label={t("detail.message", { name: person.username })}
          onPress={() => router.push({ pathname: "/chat/[id]", params: { id: person.id } })}
        />
      )}
    </View>
  )
}

export const People = ({ report }: { report: Report }) => {
  const { t } = useText()
  return (
    <View style={styles.list}>
      <Line person={report.reporter ?? null} label={report.isAnonymous && report.isMine ? t("detail.hidden") : t("role.CITIZEN")} />
      {report.officer && <Line person={report.officer} label={t("role.OFFICER")} />}
      {report.worker && <Line person={report.worker} label={t("role.WORKER")} />}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: 16, paddingTop: 6 },
  line: { flexDirection: "row", alignItems: "center", gap: 14 },
  text: { flex: 1, gap: 1 },
})
