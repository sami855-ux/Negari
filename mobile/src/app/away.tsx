import { Palmtree, UserRound } from "@/components/icons"
import { useState } from "react"
import { StyleSheet, View } from "react-native"
import { Avatar, Section, Skeleton } from "@/components/bits"
import { Button } from "@/components/button"
import { Choice } from "@/components/choice"
import { Days, dayAfter } from "@/components/days"
import { Screen, goBack } from "@/components/screen"
import { Text } from "@/components/text"
import { awayLine, awayNote } from "@/lib/away"
import { useGet, useSend } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { useMe, useSession, useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Me, Officer } from "@/lib/types"

const Deputies = ({ value, onChange }: { value: string; onChange: (id: string) => void }) => {
  const { t } = useText()
  const me = useMe()
  const { data } = useGet<Officer[]>("/users/officers")
  return (
    <Section title={t("away.who")} style={styles.part}>
      <Text color={colors.muted}>{t("away.whoHint")}</Text>
      {data ? (
        <View accessibilityRole="radiogroup" style={styles.list}>
          <Choice mark={<Nobody />} title={t("away.nobody")} isOn={!value} onPress={() => onChange("")} />
          {data
            .filter(({ id }) => id !== me.id)
            .map((officer) => (
              <Choice
                key={officer.id}
                mark={<Avatar person={officer} size={48} online={officer.isOnline} />}
                title={officer.username}
                note={officer.away ? awayNote(officer.away) : (officer.team ?? officer.region ?? undefined)}
                isOn={value === officer.id}
                onPress={() => onChange(officer.id)}
              />
            ))}
        </View>
      ) : (
        <Skeleton height={68} style={styles.loading} />
      )}
    </Section>
  )
}

const Nobody = () => (
  <View style={styles.nobody}>
    <UserRound size={21} color={colors.muted} />
  </View>
)

export default function AwayPage() {
  const { t } = useText()
  const me = useMe()
  const tone = useTone()
  const { update } = useSession()
  const { away } = me
  const [today] = useState(() => dayAfter(new Date(), 0))
  const [first, setFirst] = useState(() => (away && new Date(away.from) > today ? dayAfter(new Date(away.from), 0) : today))
  const [last, setLast] = useState<Date | null>(() => (away?.until ? dayAfter(new Date(away.until), 0) : null))
  const [deputyId, setDeputyId] = useState(away?.deputy?.id ?? "")
  const save = useSend<Me>({
    done: t("away.saved"),
    onDone: (next) => {
      update(next)
      goBack()
    },
  })
  const back = useSend<Me>({
    done: t(away?.isNow ? "away.welcome" : "away.cancelled"),
    onDone: (next) => {
      update(next)
      goBack()
    },
  })
  const submit = () =>
    save.send({
      path: "/me/away",
      method: "PUT",
      body: { from: first > today ? first : undefined, until: last && dayAfter(last, 0, 23), deputyId: deputyId || null },
    })

  return (
    <Screen
      title={t("away.title")}
      footer={
        <>
          {away && (
            <Button look="plain" busy={back.isPending} onPress={() => back.send({ path: "/me/away", method: "DELETE" })}>
              {t(away.isNow ? "away.back" : "away.cancel")}
            </Button>
          )}
          <Button busy={save.isPending} onPress={submit}>
            {t("save")}
          </Button>
        </>
      }
    >
      <View style={[styles.now, { backgroundColor: away?.isNow ? colors.warnSoft : tone.soft }]}>
        <Palmtree size={24} color={away?.isNow ? colors.warn : tone.base} />
        <View style={styles.grow}>
          <Text look="strong" color={away?.isNow ? colors.warn : tone.deep}>
            {awayLine(away)}
          </Text>
          <Text look="small" color={away?.isNow ? colors.warn : tone.deep}>
            {away ? (away.deputy ? t("away.deputy", { name: away.deputy.username }) : t("away.others")) : t("away.hereHint")}
          </Text>
        </View>
      </View>
      <Days
        needed
        label={t("away.first")}
        first={today}
        value={first}
        onChange={(day) => {
          if (!day) return
          setFirst(day)
          if (last && last < day) setLast(null)
        }}
      />
      <Days label={t("away.last")} first={first} value={last} onChange={setLast} error={save.fields.until} />
      {me.role !== "WORKER" && <Deputies value={deputyId} onChange={setDeputyId} />}
    </Screen>
  )
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  now: { flexDirection: "row", alignItems: "center", gap: 15, padding: 20, borderRadius: 28 },
  part: { gap: 4 },
  list: { gap: 2, paddingTop: 8 },
  loading: { borderRadius: 22, marginTop: 8 },
  nobody: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: colors.fill },
})
