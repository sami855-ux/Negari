import { useState } from "react"
import { StyleSheet, View } from "react-native"
import { Card } from "@/components/bits"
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
    <Card style={styles.card}>
      <Field label={t("auth.name")} value={username} onChangeText={setUsername} autoComplete="name" maxLength={60} error={fields.username} hint={me.email ?? t("account.telegram")} />
      <Button small busy={isPending} disabled={!username.trim() || username.trim() === me.username} onPress={() => send({ path: "/me", method: "PATCH", body: { username } })} style={styles.end}>
        {t("save")}
      </Button>
    </Card>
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
    <Card style={styles.card}>
      <Text look="heading">{t("account.passwordTitle")}</Text>
      <PasswordField
        label={t("account.current")}
        hint={t("account.currentHint")}
        value={values.currentPassword}
        onChangeText={(currentPassword) => setValues({ ...values, currentPassword })}
        autoComplete="current-password"
        error={fields.currentPassword && t("error.BAD_PASSWORD")}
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
        small
        busy={isPending}
        disabled={values.password.length < 8}
        onPress={() => send({ path: "/me/password", method: "PUT", body: { ...values, currentPassword: values.currentPassword || undefined } })}
        style={styles.end}
      >
        {t("account.change")}
      </Button>
    </Card>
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
    <Card style={styles.card}>
      <View style={styles.text}>
        <Text look="heading">{t("account.close")}</Text>
        <Text color={colors.muted}>{t("account.closeHint")}</Text>
      </View>
      <Button small look="plain" onPress={() => setIsOpen(true)} style={styles.end}>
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
          error={fields.currentPassword && t("error.BAD_PASSWORD")}
        />
      </Confirm>
    </Card>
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
  card: { gap: 16 },
  end: { alignSelf: "flex-end" },
  text: { gap: 4 },
})
