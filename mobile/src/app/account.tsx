import { router } from "expo-router"
import { useState } from "react"
import { ScrollView, StyleSheet, View } from "react-native"
import { Section } from "@/components/bits"
import { Button } from "@/components/button"
import { Choice } from "@/components/choice"
import { Field, PasswordField } from "@/components/field"
import { Mail, MapPin, Smartphone } from "@/components/icons"
import { Line } from "@/components/line"
import { Screen } from "@/components/screen"
import { Confirm, Sheet } from "@/components/sheet"
import { Text } from "@/components/text"
import { toast } from "@/components/toast"
import { setToken } from "@/lib/api"
import { useConfig, useGet, useSend } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { useMe, useSession } from "@/lib/session"
import { saveToken } from "@/lib/storage"
import { colors } from "@/lib/theme"
import type { Me, Named } from "@/lib/types"

const Name = () => {
  const { t } = useText()
  const me = useMe()
  const { update } = useSession()
  const [username, setUsername] = useState(me.username)
  const { send, isPending, fields } = useSend<Me>({ done: t("saved"), onDone: update })
  return (
    <View style={styles.part}>
      <Field label={t("auth.name")} value={username} onChangeText={setUsername} autoComplete="name" maxLength={60} error={fields.username} />
      <Button look="plain" busy={isPending} disabled={!username.trim() || username.trim() === me.username} onPress={() => send({ path: "/me", method: "PATCH", body: { username } })}>
        {t("save")}
      </Button>
    </View>
  )
}

const KINDS = [
  { kind: "email", icon: Mail, name: "auth.email" },
  { kind: "phone", icon: Smartphone, name: "auth.phone" },
] as const

/** Both work for signing in, so whoever loses one still has the other. */
const Contacts = () => {
  const { t } = useText()
  const me = useMe()
  const takesPhones = useConfig()?.phoneNumbers
  return (
    <Section title={t("account.contacts")}>
      {KINDS.filter(({ kind }) => kind === "email" || takesPhones || me.phone).map(({ kind, icon, name }) => (
        <Line key={kind} icon={icon} title={me[kind] ?? t("account.notAdded")} hint={t(name)} onPress={() => router.push({ pathname: "/contact", params: { kind } })} />
      ))}
    </Section>
  )
}

const Area = () => {
  const { t } = useText()
  const me = useMe()
  const { update } = useSession()
  const [isOpen, setIsOpen] = useState(false)
  const { data = [] } = useGet<Named[]>("/public/regions", { staleTime: 60 * 60_000 })
  const { send } = useSend<Me>({ done: t("saved"), onDone: update })
  const pick = (regionId: string) => {
    setIsOpen(false)
    if (regionId !== me.region?.id) send({ path: "/me", method: "PATCH", body: { regionId } })
  }
  if (!data.length) return null
  return (
    <Section title={t("account.area")}>
      <Line icon={MapPin} title={me.region?.name ?? t("account.areaNone")} hint={t("account.areaHint")} onPress={() => setIsOpen(true)} />
      <Sheet open={isOpen} onClose={() => setIsOpen(false)} title={t("account.area")}>
        <ScrollView style={styles.areas} showsVerticalScrollIndicator={false}>
          <View style={styles.inset}>
            {data.map(({ id, name }) => (
              <Choice key={id} title={name} isOn={id === me.region?.id} onPress={() => pick(id)} />
            ))}
          </View>
        </ScrollView>
      </Sheet>
    </Section>
  )
}

const Password = () => {
  const { t } = useText()
  const { hasPassword } = useMe()
  const [values, setValues] = useState({ currentPassword: "", password: "" })
  const { send, isPending, fields } = useSend<{ token: string }>({
    done: t("account.changed"),
    onDone: ({ token }) => {
      setToken(token)
      saveToken(token)
      setValues({ currentPassword: "", password: "" })
    },
  })
  return (
    <Section title={t("account.passwordTitle")} style={styles.part}>
      {hasPassword && (
        <PasswordField
          label={t("account.current")}
          value={values.currentPassword}
          onChangeText={(currentPassword) => setValues({ ...values, currentPassword })}
          autoComplete="current-password"
          error={fields.currentPassword}
        />
      )}
      <PasswordField
        label={t("account.new")}
        hint={t("auth.passwordHint")}
        value={values.password}
        onChangeText={(password) => setValues({ ...values, password })}
        autoComplete="new-password"
        error={fields.password}
      />
      <Button
        look="plain"
        busy={isPending}
        disabled={values.password.length < 8}
        onPress={() => send({ path: "/me/password", method: "PUT", body: { ...values, currentPassword: values.currentPassword || undefined } })}
      >
        {t("account.change")}
      </Button>
    </Section>
  )
}

const Close = () => {
  const { t } = useText()
  const { hasPassword } = useMe()
  const { signOut } = useSession()
  const [isOpen, setIsOpen] = useState(false)
  const [currentPassword, setCurrentPassword] = useState("")
  const { send, isPending, fields } = useSend({
    onDone: async () => {
      setIsOpen(false)
      await signOut()
      toast.info(t("account.closed"))
    },
  })
  return (
    <Section title={t("account.close")} style={styles.part}>
      <Text color={colors.muted}>{t("account.closeHint")}</Text>
      <Button look="plain" onPress={() => setIsOpen(true)}>
        {t("account.close")}
      </Button>
      <Confirm
        open={isOpen}
        onClose={() => setIsOpen(false)}
        danger
        busy={isPending}
        title={t("account.closeAsk")}
        hint={t("account.closeAskHint")}
        action={t("account.close")}
        onConfirm={() => send({ path: "/me", method: "DELETE", body: { currentPassword: currentPassword || undefined } })}
      >
        {hasPassword && <PasswordField label={t("account.current")} value={currentPassword} onChangeText={setCurrentPassword} error={fields.currentPassword} />}
      </Confirm>
    </Section>
  )
}

export default function AccountPage() {
  const { t } = useText()
  const { role } = useMe()
  return (
    <Screen title={t("profile.account")}>
      <Name />
      <Contacts />
      {role === "CITIZEN" && <Area />}
      <Password />
      <Close />
    </Screen>
  )
}

const styles = StyleSheet.create({
  part: { gap: 14, paddingBottom: 12 },
  areas: { maxHeight: 380 },
  inset: { paddingHorizontal: 10 },
})
