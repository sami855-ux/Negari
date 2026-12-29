import { useState } from "react"
import { StyleSheet, View } from "react-native"
import { awayNote } from "@/lib/away"
import { useGet } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { useMe } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Officer, Report, Team, Worker } from "@/lib/types"
import { Avatar, Empty, Failed, Loading } from "../bits"
import { Chips } from "../chips"
import { Choice } from "../choice"
import { Building2, UserRoundX, UsersRound } from "../icons"

type Pick = { value: string; onChange: (id: string) => void }

const noteOf = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(", ")

export const Workers = ({ value, onChange }: Pick) => {
  const { t, tn } = useText()
  const { data, error, refetch } = useGet<Worker[]>("/users/workers")
  if (error && !data) return <Failed error={error} retry={refetch} />
  if (!data) return <Loading />
  if (!data.length) {
    return (
      <Empty icon={UserRoundX} title={t("do.noWorkers")}>
        {t("do.noWorkersHint")}
      </Empty>
    )
  }
  return (
    <View style={styles.list} accessibilityRole="radiogroup">
      {data.map((worker) => (
        <Choice
          key={worker.id}
          mark={<Avatar person={worker} size={48} online={worker.isOnline} />}
          title={worker.username}
          note={noteOf(worker.away ? awayNote(worker.away) : worker.openTasks ? tn("tasks.open", worker.openTasks) : t("do.free"), worker.team ?? worker.region)}
          isOn={value === worker.id}
          onPress={() => onChange(worker.id)}
          disabled={Boolean(worker.away)}
        />
      ))}
    </View>
  )
}

const Officers = ({ report, value, onChange }: Pick & { report: Report }) => {
  const { t, tn } = useText()
  const { data, error, refetch } = useGet<Officer[]>("/users/officers")
  if (error && !data) return <Failed error={error} retry={refetch} />
  if (!data) return <Loading />
  const others = data.filter(({ id }) => id !== report.officer?.id)
  if (!others.length) return <Empty icon={UserRoundX} title={t("do.noOfficers")} />
  return (
    <View style={styles.list} accessibilityRole="radiogroup">
      {others.map((officer) => (
        <Choice
          key={officer.id}
          mark={<Avatar person={officer} size={48} online={officer.isOnline} />}
          title={officer.username}
          note={noteOf(officer.away ? awayNote(officer.away) : tn("do.reports", officer.openReports), officer.team ?? officer.region)}
          isOn={value === officer.id}
          onPress={() => onChange(officer.id)}
        />
      ))}
    </View>
  )
}

const Teams = ({ report, value, onChange }: Pick & { report: Report }) => {
  const { t, tn } = useText()
  const { data, error, refetch } = useGet<Team[]>("/teams")
  if (error && !data) return <Failed error={error} retry={refetch} />
  if (!data) return <Loading />
  if (!data.length) {
    return (
      <Empty icon={UsersRound} title={t("do.noTeams")}>
        {t("do.noTeamsHint")}
      </Empty>
    )
  }
  return (
    <View style={styles.list} accessibilityRole="radiogroup">
      {data.map(({ id, name, kind, members }) => {
        const Icon = kind === "PARTNER" ? Building2 : UsersRound
        const hasIt = report.team?.id === id
        return (
          <Choice
            key={id}
            mark={
              <View style={styles.mark}>
                <Icon size={21} color={colors.ink} />
              </View>
            }
            title={name}
            note={hasIt ? t("do.reassign.hasIt") : kind === "PARTNER" ? t("do.reassign.partner") : tn("do.people", members.length)}
            isOn={value === id}
            onPress={() => onChange(id)}
            disabled={hasIt}
          />
        )
      })}
    </View>
  )
}

export type Taker = { officerId?: string; teamId?: string }

/** Another officer, a team of the city, or an outside partner such as the water utility. */
export const Takers = ({ report, value, onChange }: { report: Report; value: Taker; onChange: (value: Taker) => void }) => {
  const { t } = useText()
  const me = useMe()
  const [kind, setKind] = useState(report.officer?.id === me.id ? "team" : "officer")
  return (
    <View style={styles.takers}>
      <Chips
        value={kind}
        onChange={(next) => {
          setKind(next)
          onChange({})
        }}
        options={[
          { key: "team", name: t("do.reassign.team") },
          { key: "officer", name: t("role.OFFICER") },
        ]}
      />
      {kind === "team" ? (
        <Teams report={report} value={value.teamId ?? ""} onChange={(teamId) => onChange({ teamId })} />
      ) : (
        <Officers report={report} value={value.officerId ?? ""} onChange={(officerId) => onChange({ officerId })} />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: 2 },
  takers: { gap: 14 },
  mark: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: colors.fill },
})
