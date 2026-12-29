import { router } from "expo-router"
import { useState } from "react"
import { View } from "react-native"
import { Button } from "@/components/button"
import { ContactField } from "@/components/contact"
import { Field, PasswordField } from "@/components/field"
import { GoogleButton } from "@/components/google-button"
import { Screen } from "@/components/screen"
import { Text } from "@/components/text"
import { useSend } from "@/lib/hooks"
import { getLocale, useText } from "@/lib/i18n"
import { colors } from "@/lib/theme"

export default function Signup() {
  const { t } = useText()
  const [values, setValues] = useState({ username: "", contact: "", password: "" })
  const { send, isPending, fields } = useSend<{ contact: string }>({
    onDone: ({ contact }) => router.replace({ pathname: "/verify", params: { contact } }),
  })
  const set = (name: keyof typeof values) => (value: string) => setValues({ ...values, [name]: value })
  const submit = () => send({ path: "/auth/register", body: { ...values, contact: values.contact.trim(), locale: getLocale() } })
  const isReady = values.username.trim() && values.contact.trim() && values.password.length >= 8

  return (
    <Screen>
      <View style={{ gap: 6 }}>
        <Text look="title">{t("auth.create")}</Text>
        <Text color={colors.muted}>{t("auth.createHint")}</Text>
      </View>
      <Field label={t("auth.name")} value={values.username} onChangeText={set("username")} autoComplete="name" textContentType="name" maxLength={60} error={fields.username} />
      <ContactField value={values.contact} onChangeText={set("contact")} error={fields.contact} />
      <PasswordField
        label={t("auth.password")}
        value={values.password}
        onChangeText={set("password")}
        autoComplete="new-password"
        textContentType="newPassword"
        hint={t("auth.passwordHint")}
        error={fields.password}
        onSubmitEditing={() => isReady && submit()}
      />
      <View style={{ gap: 10 }}>
        <Button onPress={submit} busy={isPending} disabled={!isReady}>
          {t("auth.createButton")}
        </Button>
        <GoogleButton />
      </View>
      <Button look="quiet" small onPress={() => router.replace("/login")} style={{ alignSelf: "center" }}>
        {t("auth.haveAccount")}
      </Button>
    </Screen>
  )
}
