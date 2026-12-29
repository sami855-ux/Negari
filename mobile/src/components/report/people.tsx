import { router } from "expo-router"
import { Building2, type LucideIcon, MessageCircle, UsersRound } from "@/components/icons"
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

const TeamLine = ({ name, label, icon: Icon }: { name: string; label: string; icon: LucideIcon }) => (
  <View style={styles.line}>
    <View style={styles.mark}>
      <Icon size={21} color={colors.ink} />
    </View>
    <View style={styles.text}>
      <Text look="strong" numberOfLines={1}>
        {name}
      </Text>
      <Text look="small" color={colors.muted}>
        {label}
      </Text>
    </View>
  </View>
)

export const People = ({ report }: { report: Report }) => {
  const { t } = useText()
  return (
    <View style={styles.list}>
      <Line person={report.reporter ?? null} label={report.isAnonymous && report.isMine ? t("detail.hidden") : t("role.CITIZEN")} />
      {report.officer && <Line person={report.officer} label={t("role.OFFICER")} />}
      {report.worker && <Line person={report.worker} label={t("role.WORKER")} />}
      {report.team && (
        <TeamLine
          name={report.team.name}
          icon={report.team.kind === "PARTNER" ? Building2 : UsersRound}
          label={t(report.team.kind === "PARTNER" ? "detail.partner" : "detail.team")}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: 16, paddingTop: 6 },
  line: { flexDirection: "row", alignItems: "center", gap: 14 },
  mark: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: colors.fill },
  text: { flex: 1, gap: 1 },
})
