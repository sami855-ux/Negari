import { useState } from "react"
import { StyleSheet, View } from "react-native"
import { Section } from "@/components/bits"
import { Button } from "@/components/button"
import { Field, PasswordField } from "@/components/field"
import { Screen } from "@/components/screen"
import { Confirm } from "@/components/sheet"
import { Text } from "@/components/text"
import { toast } from "@/components/toast"
import { setToken } from "@/lib/api"
import { useSend } from "@/lib/hooks"
import { useText } from "@/lib/i18n"
import { useMe, useSession } from "@/lib/session"
import { saveToken } from "@/lib/storage"
import { colors } from "@/lib/theme"
import type { Me } from "@/lib/types"

const Name = () => {
  const { t } = useText()
  const me = useMe()
  const { update } = useSession()
  const [username, setUsername] = useState(me.username)
  const { send, isPending, fields } = useSend<Me>({ done: t("saved"), onDone: update })
  return (
    <View style={styles.part}>
      <Field label={t("auth.name")} value={username} onChangeText={setUsername} autoComplete="name" maxLength={60} error={fields.username} hint={me.email ?? t("account.telegram")} />
      <Button look="plain" busy={isPending} disabled={!username.trim() || username.trim() === me.username} onPress={() => send({ path: "/me", method: "PATCH", body: { username } })}>
        {t("save")}
      </Button>
    </View>
  )
}

const Password = () => {
  const { t } = useText()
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
      <PasswordField
        label={t("account.current")}
        hint={t("account.currentHint")}
        value={values.currentPassword}
        onChangeText={(currentPassword) => setValues({ ...values, currentPassword })}
        autoComplete="current-password"
        error={fields.currentPassword}
      />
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
        <PasswordField
          label={t("account.current")}
          hint={t("account.currentHint")}
          value={currentPassword}
          onChangeText={setCurrentPassword}
          error={fields.currentPassword}
        />
      </Confirm>
    </Section>
  )
}

export default function AccountPage() {
  const { t } = useText()
  return (
    <Screen title={t("profile.account")}>
      <Name />
      <Password />
      <Close />
    </Screen>
  )
}

const styles = StyleSheet.create({
  part: { gap: 14, paddingBottom: 12 },
})
